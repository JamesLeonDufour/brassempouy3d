"""Calcul et comparaison des sept profils de Brassempouy."""
import argparse
import json
import time
import numpy as np
from shapely.geometry import LineString
from donnees import get, CACHE, OUT, LON, LAT, DX, DZ, osm, save
from voies import tracks

API = 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json'


def centerline():
    root, coords = osm()

    def way(ref):
        return [coords[n.get('ref')] for n in root.find(f'.//way[@id="{ref}"]').findall('nd')][::-1]

    street, church = way(392986324), way(392986320)
    assert street[-1] == church[0], 'Contrôler le raccord des voies OSM'
    path = LineString(street+church[1:4])
    assert abs(path.length-320)<1, 'Contrôler le tracé OSM'
    return np.array([path.interpolate(i).coords[0] for i in range(0,321,2)])


def elevations(key, lon, lat, name=''):
    result = []
    for i in range(0,len(lon),48):
        part = slice(i,i+48)
        x,y = ['|'.join(f'{v:.8f}' for v in axis[part]) for axis in (lon,lat)]
        filename = f'profil-{name}{key}-{i}.json'
        cached = (CACHE/filename).exists()
        raw = get(filename, API, resource=key,lon=x,lat=y,
                  delimiter='|',measures='false',zonly='false')
        points = json.loads(raw)['elevations']
        assert len(points)==len(lon[part])
        for a,b,p in zip(lon[part],lat[part],points):
            assert abs(a-p['lon'])<.000001 and abs(b-p['lat'])<.000001
            assert 50<p['z']<150, 'Vérifier la couverture altimétrique'
            result.append(p['z'])
        if not cached:
            time.sleep(.25)
    return np.array(result)


def more_profiles():
    profiles = {}
    for name, xy in tracks(*osm()):
        lon, lat = LON+xy[:,0]/DX, LAT-xy[:,1]/DZ
        lidar = elevations('ign_lidar_hd_mnt_mono_wld',lon,lat,name+'-')
        rge = elevations('ign_rge_alti_wld',lon[::10],lat[::10],name+'-')
        delta = abs(lidar[::10]-rge)
        slopes = (lidar[15:]-lidar[:-15])*100/30
        print(name, len(xy), 'points, départ et arrivée',lidar[0],lidar[-1],
              'pentes',round(min(slopes),2),round(max(slopes),2),
              'écart RGE moyen / max',round(delta.mean(),2),round(delta.max(),2),flush=True)
        rows = np.rint(np.column_stack([xy,lidar])*100).astype(int).tolist()
        for row, value in zip(rows[::10], rge):
            row.append(round(float(value)*100))
        profiles[name] = rows
    save('traces',profiles)


def compare(lon, lat):
    """Contrôles externes à pas de 20 m, jamais intégrés au maillage."""
    pairs = [(f'{a:.8f}', f'{b:.8f}') for a,b in zip(lat[::10], lon[::10])]
    locations = '|'.join(a+','+b for a,b in pairs)
    print('Distance en mètres', list(range(0, 321, 20)))
    for model in ('srtm30m', 'eudem25m'):
        raw = get('profil-'+model+'.json', 'https://api.opentopodata.org/v1/'+model,
                  locations=locations)
        values = json.loads(raw)['results']
        assert len(values) == len(pairs)
        print(model, [round(p['elevation'], 2) for p in values])
        time.sleep(1.1)
    raw = get('profil-glo90.json', 'https://api.open-meteo.com/v1/elevation',
              latitude=','.join(a for a,b in pairs), longitude=','.join(b for a,b in pairs))
    values = json.loads(raw)['elevation']
    assert len(values) == len(pairs)
    print('Copernicus GLO-90', values)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--comparer', action='store_true',
                        help='Interroger aussi Open Topo Data et Open-Meteo')
    args = parser.parse_args()
    xy = centerline()
    lon,lat = LON+xy[:,0]/DX,LAT-xy[:,1]/DZ
    lidar = elevations('ign_lidar_hd_mnt_mono_wld',lon,lat)
    rge = elevations('ign_rge_alti_wld',lon,lat)
    print('Écart absolu moyen entre les modèles IGN',round(abs(lidar-rge).mean(),3),'m')
    low = int(lidar.argmin())
    slopes = (lidar[15:]-lidar[:-15])*100/30
    print('Point bas',low*2,'m',lidar[low],'m. Arrivée',lidar[-1],'m.')
    print('Montée',round(lidar[-1]-lidar[low],2),'m sur',320-2*low,'m.')
    print('Maximum sur 30 m',round(slopes.max(),2),'% à partir de',slopes.argmax()*2,'m.')
    # Positions en centimètres dans le repère du village. Altitudes absolues en centimètres.
    rows = np.rint(np.column_stack([xy,lidar,rge])*100).astype(int).tolist()
    (OUT/'pente.json').write_text(json.dumps(rows,separators=(',',':')),encoding='utf-8')
    for i in [0,24,66,88,103,120,140,160]:
        print(2*i, f'{lat[i]:.8f}', f'{lon[i]:.8f}', lidar[i],rge[i])
    more_profiles()
    if args.comparer:
        compare(lon, lat)
