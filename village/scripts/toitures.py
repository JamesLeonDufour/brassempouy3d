"""Calcule les pans, arêtiers et faîtages sur les contours du cadastre."""
from shapely import Polygon, constrained_delaunay_triangles
from py_straight_skeleton import compute_skeleton


def toiture(outline, retry=False):
    # Coordonnées en décimètres. Les sommets de bord sont déjà dans le modèle.
    pts = list(zip(outline[::2], outline[1::2]))
    if retry:
        # Décaler les arêtes dégénérées de moins de 1 mm pendant le calcul.
        pts = [(x+.003*(i%3),y+.002*(i%4)) for i,(x,y) in enumerate(pts)]
    poly = Polygon(pts)
    assert poly.is_valid and poly.exterior.is_ccw
    try:
        sk = compute_skeleton(exterior=pts, holes=[])
        nodes = [(v.position.x, v.position.y, v.time) for v in sk.nodes]
        faces = sk.get_faces()
        # Des surfaces concaves peuvent avoir plusieurs arêtes réfléchies.
        if len(faces) != len(pts) or any(t < 0 for x, y, t in nodes):
            raise ValueError('Squelette incomplet')
        triangles = []
        ridge = set()
        area = 0
        for f in faces:
            lookup = {nodes[k][:2]: k for k in f}
            part = Polygon(lookup.keys())
            for tri in constrained_delaunay_triangles(part).geoms:
                triangles += [lookup[xy] for xy in tri.exterior.coords[:3]]
                area += tri.area
            for i, j in zip(f, f[1:]):
                if nodes[i][2] > 0 or nodes[j][2] > 0:
                    ridge.add(tuple(sorted((i, j))))
        if abs(poly.area-area) > max(.1,poly.area*.0001):
            raise ValueError('Surface incohérente')
        assert [tuple(p[:2]) for p in nodes[:len(pts)]] == pts
        return [[round(n*10) for point in nodes[len(pts):] for n in point],
                triangles, [i for pair in sorted(ridge) for i in pair]]
    except Exception as exc:
        if not retry:
            return toiture(outline, True)
        # Préserver strictement le contour au sol sur les géométries dégénérées.
        print('Toit plat de secours', type(exc).__name__, pts[0])
        return [[], [pts.index(p) for tri in constrained_delaunay_triangles(poly).geoms
                     for p in tri.exterior.coords[:3]], []]
