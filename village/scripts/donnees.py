"""Production hors ligne des couches de la maquette de Brassempouy."""
from pathlib import Path
import gzip
import json
import xml.etree.ElementTree as ET
import requests
import numpy as np
from shapely import STRtree, transform, box, Point
from shapely.geometry import shape
from shapely.ops import orient
from shapely.geometry import LineString
from toitures import toiture
from voies import strips
from PIL import Image
from scipy.ndimage import gaussian_filter, uniform_filter

ROOT = Path(__file__).resolve().parents[1]
CACHE, OUT = ROOT / '.cache', ROOT / 'dist' / 'data'
for directory in (CACHE, OUT):
    directory.mkdir(exist_ok=True, parents=True)
CAD = 'https://cadastre.data.gouv.fr/data/etalab-cadastre/2026-09-01/geojson/communes/40/40054/'
LAYERS = 'batiments communes feuilles lieux_dits parcelles prefixes_sections sections subdivisions_fiscales'.split()
LON, LAT, DX, DZ = -0.6947, 43.6344, 80700, 111111
BOX = '-0.749,43.602,-0.647,43.669'
AXIS = box(-480,-1080,480,1140)
WMS = 'https://data.geopf.fr/wms-r/wms'
UA = {'User-Agent': 'Brassempouy3D/1.0 (historical village; https://brassempouy-en-3d.chatgpt.site)'}


def get(name, url, **params):
    path = CACHE / name
    if not path.exists():
        print('Téléchargement', name, flush=True)
        res = requests.get(url, headers=UA, params=params, timeout=100)
        res.raise_for_status()
        path.write_bytes(res.content)
    return path.read_bytes()


def wfs(layer):
    result, start = [], 0
    while True:
        page = json.loads(get(layer+str(start), 'https://data.geopf.fr/wfs/ows',
                SERVICE='WFS', VERSION='2.0.0', REQUEST='GetFeature', TYPENAMES='BDTOPO_V3:'+layer,
                outputFormat='application/json', srsName='EPSG:4326', BBOX=BOX+',EPSG:4326',
                COUNT=2500, STARTINDEX=start))
        result.extend(page['features'])
        start += len(page['features'])
        if start >= int(page['numberMatched']):
            return result
        assert page['features']


def raster(key, layer, n, bbox, fmt):
    return get(key, WMS, SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap', LAYERS=layer, STYLES='',
               CRS='EPSG:4326', BBOX=bbox, WIDTH=n, HEIGHT=n, FORMAT=fmt)


def dem(key, step, size):
    radius = size*step/2
    bbox = f'{LAT-radius/DZ},{LON-radius/DX},{LAT+radius/DZ},{LON+radius/DX}'
    data = raster(key, 'RGEALTI-MNT_PYR-ZIP_FXX_LAMB93_WMS', size, bbox, 'image/x-bil;bits=32')
    grid = np.frombuffer(data, '<f4').reshape(size, size)
    assert grid.min() > 0 and grid.max() < 300
    return np.rint(gaussian_filter(grid, 0.63) * 5).astype(int).flatten().tolist()


def deltas(grid,scale):
    nodes = np.rint(grid*scale).astype(int)
    return np.diff(nodes,axis=1,prepend=0).flatten().tolist()


def lidar(x0,z0,width,height,step):
    # Le pas de l’extraction est indépendant de la résolution nominale du MNT.
    s = step/2
    bbox = f'{LAT-(z0+step*(height-1)+s)/DZ},{LON+(x0-s)/DX},{LAT-(z0-s)/DZ},{LON+(x0+step*(width-1)+s)/DX}'
    key = f'LD-{x0}-{z0}-{width}-{height}-{step}-LAMB93.bil'
    raw = get(key,WMS,SERVICE='WMS',VERSION='1.3.0', REQUEST='GetMap',
              LAYERS='IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93',
              STYLES='',CRS='EPSG:4326',BBOX=bbox,WIDTH=width,HEIGHT=height,FORMAT='image/x-bil;bits=32')
    grid = np.frombuffer(raw,'<f4').reshape(height,width)
    assert grid.min()>0 and grid.max()<300
    return grid


def terrain():
    root, coords = osm()
    detail = lidar(-480,-1080,961,2221,1)
    center = detail[720:1441,120:841]
    axis = lidar(-480,-1080,481,1111,2)
    outer = np.array(dem('commune.bil',30,241)).reshape(241,241)
    return dict(strips=strips(root,coords,detail), street=deltas(center[340:677,312:409],50),
                near=deltas(gaussian_filter(center,1.15)[::4,::4],10),
                axis=deltas(gaussian_filter(axis,.9)[::3,::3],5),far=deltas(outer,1))


def projected(feature):
    return transform(shape(feature['geometry']), lambda xy: (xy - [LON, LAT])*[DX, -DZ]).buffer(0)


def parts(g):
    if g.geom_type == 'Polygon':
        if not g.is_empty:
            yield g
    elif hasattr(g, 'geoms'):
        for sub in g.geoms:
            yield from parts(sub)


def flat(coords, scale=10):
    return [round(x*scale) for pair in coords for x in pair]


def rings(g):
    return [flat(r.coords[:-1]) for r in [g.exterior, *g.interiors]]


def save(name, value):
    body = json.dumps(value, separators=(',', ':'), ensure_ascii=False).encode()
    file = OUT/(name+'.bin')
    file.write_bytes(gzip.compress(body, compresslevel=9, mtime=0))
    print(name, file.stat().st_size, 'octets')


def cadastre():
    cad, fields = {}, []
    for layer in LAYERS:
        data = get(layer, CAD+'cadastre-40054-'+layer+'.json.gz')
        records = json.loads(gzip.decompress(data) if data[:2] == b'\x1f\x8b' else data)['features']
        cad[layer] = []
        for record in records:
            geo = projected(record)
            cad[layer].append([record['properties'], [rings(p) for p in parts(geo)]])
            if layer == 'parcelles':
                for p in parts(geo):
                    if p.area > 90:
                        tol = 0.6 if p.intersects(AXIS) else 4
                        fields.append(flat(p.simplify(tol).exterior.coords[:-1], 1))
        print(layer, len(records))
    save('cadastre', cad)
    return cad['batiments'], fields


def houses(records):
    ign = wfs('batiment')
    polygons = [projected(f) for f in ign]
    search = STRtree(polygons)
    buildings, matches = [], 0
    for index, (props, footprints) in enumerate(records):
        for exterior, *_ in footprints:
            from shapely import Polygon
            p = Polygon(np.array(exterior).reshape(-1, 2)/10).buffer(0)
            candidates = [(p.intersection(polygons[j]).area, j) for j in search.query(p)]
            h, roof_base, roof_top, usage = None, None, None, None
            if candidates and max(candidates)[0] > 0.35*p.area:
                attrs = ign[max(candidates)[1]]['properties']
                h = attrs['hauteur']
                roof_base = attrs['altitude_minimale_toit']
                roof_top = attrs['altitude_maximale_toit']
                usage = attrs['usage_1']
                if h:
                    matches += 1
            height = h or (3 if p.area < 80 or props['type']=='02' else 5.8)
            for part in parts(p):
                simple = orient(part.simplify(.17), sign=1)
                rectangle = simple.minimum_rotated_rectangle
                a = np.array(rectangle.exterior.coords)
                e = max(np.diff(a, axis=0), key=np.linalg.norm)
                contour = flat(simple.exterior.coords[:-1])
                category = 1 if usage in ('Agricole','Industriel') else 2 if props['type']=='02' else 0
                buildings.append([index, round(height*10), round(np.arctan2(e[1], e[0])*1000),
                                  contour, int(bool(h)), toiture(contour),
                                  round((roof_base-124)*10) if roof_base else None,
                                  round((roof_top-124)*10) if roof_top else None,category])
    print('Hauteurs IGN appariées', matches, '/', len(buildings))
    return buildings


def woods():
    result = []
    for f in wfs('zone_de_vegetation'):
        geo = projected(f).intersection(box(-3600,-3600,3600,3600))
        for p in parts(geo):
            tol = 1.8 if p.intersects(AXIS) or p.distance(Point(-1932,550)) < 200 else 7
            if p.area > 80:
                result.append([flat(r.coords[:-1],1) for r in
                               [p.simplify(tol).exterior, *p.simplify(tol).interiors]])
    return result


def osm():
    root = ET.fromstring(get('osmfull', 'https://api.openstreetmap.org/api/0.6/map',
                             bbox='-0.749,43.602,-0.657,43.669'))
    coords = {n.get('id'): ((float(n.get('lon'))-LON)*DX, (LAT-float(n.get('lat')))*DZ)
              for n in root.iter('node')}
    return root, coords


def roads():
    root, coords = osm()
    result = []
    for way in root.iter('way'):
        tags = {t.get('k'): t.get('v') for t in way.findall('tag')}
        kind = tags.get('highway')
        if tags.get('waterway') in ('stream','river'):
            kind = 'stream'
        if tags.get('natural') == 'water' or tags.get('leisure') == 'swimming_pool':
            kind = 'water'
        if tags.get('amenity') == 'parking':
            kind = 'parking'
        if kind:
            points = [coords[pt.get('ref')] for pt in way.findall('nd')]
            line = LineString(points)
            tol = .22 if line.intersects(AXIS) else 3.2
            result.append([kind, flat(line.simplify(tol).coords)])
    save('osm', result)


def aerial():
    # Deux prises de vue fournies par le même service, avec une emprise identique.
    bbox = '43.6242,-0.7004,43.6440,-0.689'
    for name, suffix, fmt in [('ancien.png', '.1950-1965','png'), ('actuel.jpg','','jpeg')]:
        data = get('axe-'+name, WMS, SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap',
                   LAYERS='ORTHOIMAGERY.ORTHOPHOTOS'+suffix, STYLES='', CRS='EPSG:4326',
                   BBOX=bbox, WIDTH=680, HEIGHT=1626, FORMAT='image/'+fmt)
        assert data[:2] in (b'\x89P', b'\xff\xd8')
        (OUT/name).write_bytes(data)


def hedges():
    # Repérer des zones de végétation probable dans les prés, hors du centre stylisé.
    # Le contraste local écarte les grandes surfaces uniformes des cultures sombres.
    with Image.open(OUT/'actuel.jpg') as photo:
        assert photo.size == (680,1626)
        r,g,b = np.asarray(photo.convert('RGB'), dtype=float).transpose(2,0,1)
    avg = uniform_filter(g,7)
    variance = uniform_filter(g*g,7)-avg*avg
    green = (avg<92) & (variance>100) & (g<105) & (g>=r) & (g>b+3)
    v,u = np.nonzero(green[3::5,3::5])
    z = (5*v+3.5)*2200/1626-1066.67
    # Une maille tous les cinq pixels, 136 colonnes. Codage par écarts successifs.
    cells = (v*136+u)[np.abs(z)>360]
    return np.diff(cells,prepend=0).tolist()


if __name__ == '__main__':
    records, fields = cadastre()
    roads()
    aerial()
    save('village', dict(buildings=houses(records), fields=fields, woods=woods(), hedges=hedges(),
                         **terrain()))

