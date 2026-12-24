"""Télécharge des fichiers et miniatures existants, sans retoucher les originaux."""
from donnees import ROOT, get, aerial

BASE = 'https://upload.wikimedia.org/wikipedia/commons/'
FILES = {
    'bareit.jpg': '2/26/Brassempouy_batiment-144_Rue_du_Musee_20260704_205259.jpg',
    'fouilles.jpg': 'c/c1/Grotte_du_Pape_%C3%A0_Brassempouy%2C_fin_des_fouilles_de_Piette_et_Laporterie%2C_vers_1897.jpg',
    'bourg.jpg': '9/91/Brassempouy_%28Landes%29_-_Bourg.jpg',
    'planche.png': '5/55/Smithsonian_Report_%281909%29%2C_0655.png',
    'dame.jpg': '8/89/Dame_de_Brassempouy.jpg',
    'parvis.jpg': '9/9b/Brassempouy_2.JPG',
    'eglise.jpg': '9/91/Brassempouy_01.JPG',
    'mairie.jpg': 'e/e0/Brassempouy_Mairie_Maison_de_la_Dame.JPG',
    'campagne.jpg': 'a/aa/Brassempouy_panorama-village_20260704_172549.jpg',
    'moulage.jpg': 'b/ba/Brassempouy_dc.jpg',
}


def download(filename, src, width, destination):
    file = destination / filename
    if file.exists():
        return
    suffix = f"thumb/{src}/{width}px-{src.split('/')[-1]}" if width else src
    content = get(f'{width}-{filename}', BASE + suffix)
    assert content[:2] in (b'\x89P', b'\xff\xd8')
    file.write_bytes(content)


if __name__ == '__main__':
    folder = ROOT / 'dist' / 'assets'
    mini = folder / 'mini'
    mini.mkdir(parents=True, exist_ok=True)
    for name, src in FILES.items():
        size = None if name in ('fouilles.jpg','bourg.jpg') else 960
        download(name, src, size, folder)
        download(name, src, 250, mini)
    aerial()
    (mini / 'ancien.png').write_bytes(get('mini-axe.png', 'https://data.geopf.fr/wms-r/wms',
        SERVICE='WMS',VERSION='1.3.0',REQUEST='GetMap',STYLES='',CRS='EPSG:4326',
        LAYERS='ORTHOIMAGERY.ORTHOPHOTOS.1950-1965',WIDTH=105,HEIGHT=251,
        BBOX='43.6242,-0.7004,43.6440,-0.689',FORMAT='image/png'))
