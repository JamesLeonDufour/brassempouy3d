"""Télécharge les vues brutes déjà orthorectifiées sur une même fenêtre du bourg."""
from pathlib import Path
import json
import time
import requests
from PIL import Image, ImageStat
from io import BytesIO

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist' / 'data' / 'epoques'
URL = 'https://data.geopf.fr/'
BOX = '43.6242,-0.7004,43.6440,-0.689'
# Les trois bandes ont la même latitude angulaire. Le fichier central est conservé.
BANDS = {'': '43.6308,-0.7004,43.6374,-0.689',
         '-nord': '43.6374,-0.7004,43.6440,-0.689',
         '-sud': '43.6242,-0.7004,43.6308,-0.689'}
LAYERS = {'1957': 'ORTHOPHOTOS.1950-1965', '1974': 'ORTHOPHOTOS.1965-1980'}
LAYERS.update({str(y): 'ORTHOPHOTOS'+str(y) for y in [2002,2007,2009,2012,2015,2018,2021,2024]})
LAYERS.update({'s'+str(y): 'ORTHO-SAT.SPOT.'+str(y) for y in range(2014,2026)})


def fetch(path, **params):
    for i in range(4):
        try:
            r = requests.get(URL+path, params=params, timeout=60)
            r.raise_for_status()
            return r.content
        except requests.RequestException:
            if i == 3:
                raise
            time.sleep(2**i)


def flights():
    # date_vol du graphe de mosaïquage, distincte du millésime de la collection.
    from shapely.geometry import box, shape
    s,w,n,e = map(float, BOX.split(','))
    area = box(w,s,e,n)
    crs = 'urn:ogc:def:crs:OGC:1.3:CRS84'
    for k in ['1957','1974','2024']:
        suffix = 'GRAPHE-MOSAIQUAGE' if k=='2024' else 'GRAPHE.'+LAYERS[k].split('.')[-1]
        layer = 'ORTHOIMAGERY.ORTHOPHOTOS.'+suffix+':graphe_bdortho'
        data = fetch('wfs/ows', SERVICE='WFS', VERSION='2.0.0', REQUEST='GetFeature',
                     TYPENAMES=layer, BBOX=f'{w},{s},{e},{n},{crs}', SRSNAME=crs,
                     OUTPUTFORMAT='application/json', COUNT=60)
        dates = {f['properties']['date_vol'] for f in json.loads(data)['features']
                 if f['properties']['dep']=='40' and shape(f['geometry']).covers(area)}
        print(k, dates, flush=True)
        if not dates or any(date[:4]!=k for date in dates):
            raise ValueError('Vérifier le graphe de mosaïquage pour '+k)


def details():
    # Même couche, sur les 30 % centraux en longitude et les 67 % sud en latitude.
    for year in ['2018','2021','2024']:
        dest = OUT / (year+'-bourg.jpg')
        if dest.exists():
            continue
        raw = fetch('wms-r/wms', SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap',
                    LAYERS='ORTHOIMAGERY.ORTHOPHOTOS'+year, STYLES='', CRS='EPSG:4326',
                    BBOX='43.6308,-0.69641,43.635222,-0.69299', WIDTH=1380, HEIGHT=2457,
                    FORMAT='image/jpeg')
        with Image.open(BytesIO(raw)) as im:
            if im.size!=(1380,2457) or ImageStat.Stat(im).stddev[0]<5:
                raise ValueError('Détail manquant pour '+year)
        dest.write_bytes(raw)
        print(dest.name, len(raw), flush=True)


def collect():
    OUT.mkdir(exist_ok=True,parents=True)
    for k,layer in LAYERS.items():
        for suffix, bounds in BANDS.items():
            historic = k in ('1957','1974')
            dest = OUT / (k+suffix+('.png' if historic else '.jpg'))
            w,h = (720,574) if k.startswith('s') else (1600,1275)
            if dest.exists():
                raw = dest.read_bytes()
            else:
                raw = fetch('wms-r/wms', SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap',
                            LAYERS='ORTHOIMAGERY.'+layer, STYLES='', CRS='EPSG:4326',
                            BBOX=bounds, WIDTH=w, HEIGHT=h, FORMAT='image/png' if historic else 'image/jpeg')
            with Image.open(BytesIO(raw)) as im:
                if im.size!=(w,h) or ImageStat.Stat(im).stddev[0]<5:
                    raise ValueError('Couverture absente ou uniforme pour '+k)
            if not dest.exists():
                dest.write_bytes(raw)
            print(dest.name, len(raw), flush=True)


if __name__ == '__main__':
    flights()
    collect()
    details()
