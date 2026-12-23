"""Bonnet louvres, lock plates and window rivets. Master metres: x lateral, y forward, z up."""
import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import atlas
from lamps import lathe
from panels import Panels, punch

# Louvre opening in plan (lateral, forward), front to rear, traced from the scan's own vent.
INNER = [(.350, 1.615), (.418, 1.300)]
OUTER = [(.405, 1.600), (.545, 1.520), (.605, 1.405), (.672, 1.262)]
# Share of the opening from the front, height against the bonnet, paint up to the next row.
PROFILE = [(-.03, -.006, 'gloss'), (.02, -.050, 'mesh'), (.17, -.030, 'mesh'), (.32, -.008, 'graphite'), (.46, -.004, 'gloss'),
           (.47, -.052, 'mesh'), (.71, -.030, 'mesh'), (.96, -.008, 'graphite'), (1.03, -.006, None)]
LOCK = .360, 2.165
SIDE_RIVETS = [(-.22, 1.200), (-.06, 1.200), (.08, 1.197), (.16, 1.183), (.26, 1.135), (.355, 1.085), (.43, 1.047), (-.305, 1.160), (-.305, 1.085)]
SCREEN_RIVETS = [(.545, .45), (.590, .70), (.630, .95)]


def fit(tree, points):
    """A smooth bonnet through sampled plan points."""
    def terms(x, y):
        x, y = np.asarray(x) - points[0][0], np.asarray(y) - points[0][1]
        return np.stack([x**i * y**j for i in range(4) for j in range(4 - i)], axis=-1)

    z = [tree.ray_cast(Vector((x, y, 2)), Vector((0, 0, -1)))[0].z for x, y in points]
    weights = np.linalg.lstsq(terms(*np.transpose(points)), z, rcond=None)[0]
    return lambda x, y, up=0.: Vector((x, y, float(terms(x, y) @ weights) + up))


def louvres(body, panels):
    tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices for p in body.data.polygons])
    around = [(x, y) for x in np.arange(.31, .74, .03) for y in np.arange(1.30, 1.71, .03)
              if x < .33 or y > 1.63 or x > .60 + 1.1 * max(0, 1.45 - y) and y < 1.6]
    skin = fit(tree, around)
    ring = [INNER[0], *OUTER, INNER[1]]
    punch(body, [(skin(x, y), Vector((0, 0, 1))) for x, y in ring])

    def along(edge, t):
        edge = np.array(edge)
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(edge, axis=0).T))] / np.hypot(*np.diff(edge, axis=0).T).sum()
        k = min(max(int(np.searchsorted(run, t)) - 1, 0), len(run) - 2)
        return edge[k] + (edge[k + 1] - edge[k]) * (t - run[k]) / (run[k + 1] - run[k])

    across = (-.04, 0, .5, 1, 1.04)
    rows = [[skin(*(along(INNER, t) * (1 - s) + along(OUTER, t) * s), up if 0 <= s <= 1 else -.006) for s in across]
            for t, up, _ in PROFILE]
    left, low, width, height = atlas.MESH

    def uv(i, j, r, c):
        name = PROFILE[i][2]
        if name == 'mesh' and 0 < j < 3:
            return panels.swatch(left + c * width, low + r * height)
        return panels.swatch(*atlas.CARD_ROWS['gloss' if name == 'mesh' or j in (0, 3) else name])

    panels.sheet(rows, 'gloss', (0, 0, 1), uv)


def locks(body, panels):
    """The scan left a melted ring under each bonnet lock. Flatten it and seat a plate."""
    x, y = LOCK
    tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices for p in body.data.polygons])
    skin = fit(tree, [(x + a, y + b) for a in np.linspace(-.085, .085, 11) for b in np.linspace(-.085, .085, 11)
                      if max(abs(a), abs(b)) > .058])
    for v in body.data.vertices:
        if abs(abs(v.co.x) - x) < .055 and abs(v.co.y - y) < .055 and v.co.z > .6:
            v.co.z = skin(abs(v.co.x), v.co.y).z
    rings = []
    for grow, up in ((0, -.004), (0, .006), (-.004, .009), (None, .009)):
        a, b, cut = (0, 0, 0) if grow is None else (.036 + grow, .048 + grow, .012)
        rings.append([skin(x + i, y + j, up) for i, j in
                      ((a, b - cut), (a - cut, b), (cut - a, b), (-a, b - cut), (-a, cut - b), (cut - a, -b), (a - cut, -b), (a, cut - b), (a, b - cut))])
    for low, high in zip(rings, rings[1:]):
        for k in range(8):
            panels.sheet([low[k:k + 2], high[k:k + 2]], 'gloss', (low[k] + low[k + 1]) / 2 - skin(x, y, -.02))
    lathe(panels, skin(x, y), Vector((0, 0, 1)), ((.012, .009), (.009, .015), (0, .015)), ('chrome', 'chrome'), 6)


def rivets(body, canopy, panels):
    verts, faces = [], []
    for obj in (body, canopy):
        faces += [[len(verts) + i for i in p.vertices] for p in obj.data.polygons]
        verts += [v.co.copy() for v in obj.data.vertices]
    tree = BVHTree.FromPolygons(verts, faces)
    casts = [((2, y, z), (-1, 0, 0)) for y, z in SIDE_RIVETS] + [((x, y, 2), (0, 0, -1)) for x, y in SCREEN_RIVETS]
    for start, way in casts:
        point, normal, *_ = tree.ray_cast(Vector(start), Vector(way))
        normal *= -1 if normal.dot(Vector(way)) > 0 else 1
        a = normal.orthogonal().normalized() * .0055
        b = normal.cross(a)
        first = len(panels.verts)
        panels.verts += [point + normal * .002 + a * math.cos(k * math.pi / 3) + b * math.sin(k * math.pi / 3) for k in range(6)]
        panels.faces.append(list(range(first, first + 6)))
        panels.uvs += [panels.swatch(*atlas.CARD_ROWS['chrome'])] * 6


def build(body, canopy, swatch):
    panels = Panels(swatch)
    louvres(body, panels)
    locks(body, panels)
    rivets(body, canopy, panels)
    panels.join(body)
