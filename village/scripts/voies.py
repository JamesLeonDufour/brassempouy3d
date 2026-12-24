"""Axes de promenade extraits du réseau OSM, en mètres dans le repère du bourg."""
import numpy as np
from shapely.geometry import LineString

# Une référence négative indique un parcours en sens inverse du chemin OSM.
ROUTES = {
    'duc': (992, [-88708758, -916315963, -916315958]),
    'amou': (860, [1187918885, 1187918886, 392986322]),
    'camines': (420, [-364653212]),
    'labache': (520, [-1050521887, -392986317]),
    'labat': (124, [378941357]),
    'grottes': (360, [-1187918887]),
}


def tracks(root, coords):
    def points(ref):
        way = root.find(f'.//way[@id="{abs(ref)}"]')
        assert way is not None, f'Vérifier la voie {ref}'
        path = [coords[n.get('ref')] for n in way.findall('nd')]
        return path if ref > 0 else path[::-1]

    for key, (length, refs) in ROUTES.items():
        path = []
        for ref in refs:
            nodes = points(ref)
            assert not path or path[-1] == nodes[0], f'Raccord à contrôler sur {key}'
            path.extend(nodes[1:] if path else nodes)
        line = LineString(path)
        assert length <= line.length
        yield key, np.array([line.interpolate(i).coords[0] for i in range(0, length+1, 2)])


def strips(root, coords, heights):
    """Bandes à pas de 1 m le long des axes et du parcours de l’ArchéoParc."""
    paths = [xy for key, xy in tracks(root, coords)]
    for ref in (327805183, 327805186):
        line = LineString([coords[n.get('ref')] for n in root.find(f'.//way[@id="{ref}"]').findall('nd')])
        paths.append(np.array([line.interpolate(i).coords[0] for i in range(0, round(line.length)+1)]))
    rows = {}
    for x,z in np.vstack(paths):
        for j in range(round(z)-4, round(z)+5):
            for i in range(round(x)-4, round(x)+5):
                if -42 <= i <= 42 and -14 <= j <= 310:
                    continue
                if (i-x)**2+(j-z)**2 <= 16:
                    rows.setdefault(j,set()).add(i)
    runs = []
    for z, xs in sorted(rows.items()):
        prev = None
        for x in sorted(xs):
            value = round(float(heights[z+1080,x+480])*50)
            if prev is None or x != prev+1:
                runs.append([z,x,value])
            else:
                runs[-1].append(value-last)
            prev, last = x, value
    return runs
