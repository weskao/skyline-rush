"""Rebuild the bumper below its crease: splitter, wing, grille, lamp pods and canards. The scan melted all of them.
Everything is placed by distance `s` along one plan curve, height `z` and depth `d` out from that curve."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import atlas
import lamps
from panels import Panels, carve, punch, smooth

# Plan of the fascia (lateral, forward), from sections of the scan at z .17 to .55.
LENGTH, PLAN = smooth([(0, 2.425), (.2, 2.384), (.42, 2.312), (.6, 2.228), (.78, 2.115), (.9, 2.035), (.98, 1.965),
                       (1.03, 1.895), (1.065, 1.82), (1.076, 1.785)])
# Splitter lip in plan. The step at .38 is the notch in front.png.
LIP = [(0, 2.428), (.12, 2.424), (.24, 2.42), (.355, 2.418), (.392, 2.49), (.44, 2.476), (.52, 2.442), (.6, 2.405),
       (.72, 2.343), (.84, 2.272), (.95, 2.195), (1.04, 2.118), (1.085, 2.05), (1.112, 1.95), (1.126, 1.86),
       (1.133, 1.785)]
FLOOR = .150  # top of the splitter


def plan(s):
    x, y = np.interp(s, PLAN[:, 0], PLAN[:, 1]), np.interp(s, PLAN[:, 0], PLAN[:, 2])
    a, b = (np.array([np.interp(s + e, PLAN[:, 0], PLAN[:, k]) for k in (1, 2)]) for e in (-.012, .012))
    if s < .012:
        a = np.array([-b[0], b[1]])
    along = (b - a) / np.linalg.norm(b - a)
    return Vector((x, y, 0)), Vector((-along[1], along[0], 0))


def P(s, z, d=0):
    at, out = plan(s)
    return at + out * d + Vector((0, 0, z))


def S(x):
    return float(np.interp(x, PLAN[:, 1], PLAN[:, 0]))


def curve(*points):
    xs, ys = zip(*points)
    return lambda v: float(np.interp(v, xs, ys))


# Height of the cut under the bumper's crease, by s.
TOP = curve((0, .447), (S(.45), .457), (S(.56), .474), (S(.63), .508), (S(.9), .524), (LENGTH, .54))
WING = curve((S(.615), .25), (S(.78), .236), (S(.95), .224), (S(1.03), .24), (LENGTH, .285))  # top of the yellow wing
PODS = S(.605), S(.945)
BROW = curve((0, .535), (S(.45), .55), (S(.7), .585), (S(.86), .592), (1.02, .565), (1.09, .531), (LENGTH, .54))  # its seam with the shell
RIDGE = curve((FLOOR, .428), (.405, .515), (.46, .474))  # lateral line of the grille frame, by height
GRILLE = -.10
STRIPE = .112, .124  # half width of the centre stripe under and at the brow's seam


def cut(body, swatch):
    """Take the melted bumper and headlights off. Returns the original skin's depth and the headlight sockets."""
    mesh = body.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [f.vertices[:] for f in mesh.polygons])
    socket = lamps.Socket(tree)

    def skin(s, z):
        at, out = plan(s)
        hit = tree.ray_cast(at + out * .3 + Vector((0, 0, z)), -out, .5)[0]
        return .3 - (at + out * .3 + Vector((0, 0, z)) - hit).length if hit else 0

    stations = np.linspace(-LENGTH, LENGTH, 61)
    rings = []
    for s in stations:
        side, s = np.sign(s) or 1, abs(s)
        back = -.15 + .07 * max(0, (s - .8) / (LENGTH - .8))
        rings.append([Vector((p.x * side, p.y, p.z)) for p in
                      (P(s, 0, back), P(s, 0, .3), P(s, BROW(s), .3), P(s, BROW(s), back))])
    faces = [[4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k]
             for i in range(len(rings) - 1) for k in range(4)]
    faces += [[0, 1, 2, 3], [4 * len(rings) - 4 + k for k in range(4)]]
    carve(body, [([p for ring in rings for p in ring], faces)], swatch)
    punch(body, [(p, n) for _, p, n in lamps.rim(socket)])
    return skin, socket


def brow(panels, skin):
    """The nose above the grille. The scan's crease waved, so its depth is evened out along the car's width."""
    step = .02
    stations = np.arange(0, 1.09 + step / 2, step)
    heights = np.linspace(.43, .60, 18)
    raw = np.array([[skin(s, z) for z in heights] for s in stations])
    wide = np.concatenate((raw[:0:-1], raw, np.repeat(raw[-1:], 12, axis=0)))
    kernel = np.exp(-.5 * (np.arange(-12, 13) * step / .06) ** 2)
    even = np.apply_along_axis(np.convolve, 0, wide, kernel / kernel.sum(), 'same')[len(raw) - 1:2 * len(raw) - 1]

    def depth(s, z):
        return float(np.interp(z, heights, [np.interp(s, stations, column) for column in even.T]))

    half = curve((.44, STRIPE[0]), (.54, STRIPE[1]))
    rows = []
    for v in (-1, 0, .15, .35, .65, 1):
        row = []
        for k in np.r_[0, .5, np.linspace(1, 20, 17)]:
            s = half(TOP(0) + max(0, v) * (BROW(0) - TOP(0))) * min(k, 1)
            s += (1.09 - s) * max(0, k - 1) / 19
            low, high = TOP(s), BROW(s)
            z = low + max(0, v) * (high - low)
            blend = max(0, (v - .5) / .5)
            d = depth(s, z)
            d += blend * (skin(s, high - .0005) - depth(s, high))
            row.append(P(s, z + .004 * (v < 0), d - .035 * (v < 0)))
        rows.append(row)
    panels.sheet(rows, lambda i, j: 'yellow' if j < 2 else 'graphite', (0, 1, .2))


def splitter(panels):
    _, lip = smooth(LIP[4:], 24)
    edge = [Vector((x, y, 0)) for x, y in LIP[:4]] + [Vector((x, y, 0)) for _, x, y in lip]
    start = S(LIP[4][0])
    rows = []
    for depth, z in ((None, FLOOR + .004), (0, FLOOR), (.002, FLOOR - .003), (.002, FLOOR - .011), (.002, FLOOR - .018),
                     (-.003, FLOOR - .021), (None, FLOOR - .021)):
        row = []
        for i, p in enumerate(edge):
            if depth is None:
                p = P(S(p.x) if i < 4 else start + (LENGTH - start) * (i - 4) / (len(edge) - 5), 0, -.09)
            else:
                a, b = edge[max(0, i - 1)], edge[min(len(edge) - 1, i + 1)]
                out = Vector((a.y - b.y, b.x - a.x, 0)).normalized()
                p = p + out * depth
            row.append((p.x, p.y, z))
        rows.append(row)
    panels.sheet(rows[:2], 'graphite', (0, 0, 1))
    panels.sheet(rows[1:6], lambda i, j: 'yellow' if i == 2 else 'graphite', (.5, 1, 0))
    panels.sheet(rows[5:], 'gloss', (0, 0, -1))


def wing(panels, skin):
    """The yellow blade that sits on the splitter and wraps to the wheel arch."""
    stations = np.r_[S(.458), S(.5), S(.55), np.linspace(S(.615), LENGTH, 18)]
    inner = curve((S(.458), FLOOR + .006), (S(.615), .25))
    rows = [[], [], [], []]
    for s in stations:
        top = inner(s) if s < S(.615) else WING(s)
        end = np.clip((s - LENGTH + .12) / .12, 0, 1) ** 2
        full = min(1, (top - FLOOR) / .1)
        for row, (d, z) in zip(rows, ((-.016, top), (.024, top - .042 * full), (.034, top - .055 * full), (.044, FLOOR))):
            d = .03 + (d - .03) * full
            row.append(P(s, z, d + end * (skin(LENGTH, max(z, .17)) - .001 - d)))
    panels.sheet(rows, 'yellow', (.4, 1, .6))


def cheek(panels, skin):
    """Bumper corner from the lamp pod to the wheel arch, with the vinyl slash carried down from the shell."""
    heights = np.linspace(0, 1, 9)
    slash = [(curve((.40, 1.13), (.545, 1.262))(z), .010 * np.clip((z - .40) / .08, 0, 1)) for z in np.linspace(.23, .54, 9)]
    rows = []
    for v in heights:
        row = []
        z = .224 + v * (.545 - .224)
        middle, half = curve((.41, 1.135), (.545, 1.255))(z), .009 * float(np.clip((z - .41) / .07, 0, 1))
        marks = np.r_[np.linspace(PODS[1], middle - half, 7), np.linspace(middle + half, LENGTH, 6)]
        for s in marks:
            low, high = WING(s), TOP(s)
            h = low + v * (high - low)
            end = np.clip((s - LENGTH + .16) / .16, 0, 1) ** 2
            lift = np.clip((v - .55) / .45, 0, 1) ** 2
            d = -.012
            d += lift * (skin(s, high + .012) - .005 - d)
            d += end * (skin(LENGTH, h) - .001 - d)
            row.append(P(s, h, d))
        rows.append(row)
    panels.sheet(rows, lambda i, j: 'yellow' if j == 6 else 'graphite', (1, 1, 0))


def frame(panels):
    """Angled grille surround: a deep return, a flat front face and the yellow spear beside it."""
    spear = curve((.18, 0), (.385, .05), (.40, .046), (.418, 0))
    heights = [FLOOR + .002, .18, .22, .25, .29, .33, .37, .385, .40, .418, .44, .462]
    rows = []
    for z in heights:
        x = RIDGE(z)
        a = S(x + .026)
        b = a + spear(z)
        edge = max(b, PODS[0] if z >= .25 else S(np.interp(z, (FLOOR, .25), (.47, .615))))
        front = np.interp(z, (FLOOR, .46), (.036, .012))
        far = np.interp(z, (FLOOR, .25, .462), (.032, -.014, -.012))
        slope = lambda s: front + (far - front) * (s - a) / max(1e-6, edge - a)
        rows.append([P(S(x - .012), z, GRILLE - .02), P(S(x), z, front), P(a, z, front - .002), P(b, z, slope(b)), P(edge, z, slope(edge))])
    panels.sheet([row[:2] for row in rows], 'gloss', (-1, .3, 0))
    panels.sheet([row[1:] for row in rows], lambda i, j: 'yellow' if j == 1 else 'graphite', (.4, 1, 0))
    panels.sheet([[row[-1] for row in rows[3:]], [P(PODS[0] + .012, z, -.085) for z in heights[3:]]], 'gloss', (1, .4, 0))
    sill = np.linspace(0, S(.47), 9)
    panels.sheet([[P(s, .186, GRILLE - .01) for s in sill], [P(s, .180, -.035) for s in sill],
                  [P(s, FLOOR + .002, -.012) for s in sill]], 'graphite', (0, .4, 1))


def grille(panels):
    left, low, width, height = atlas.MESH
    across, up = np.arange(0, S(.56) + width, width), np.arange(.165, .47, height)
    panels.sheet([[P(s, z, GRILLE) for s in across] for z in up], 'gloss', (0, 1, 0),
                 lambda i, j, r, c: panels.swatch(left + c * width, low + r * height))
    for s, half in ((0, .006), (S(.31), .006)):
        front = [P(s + e, 0, d) for e, d in ((-half, GRILLE), (-half * .7, -.066), (half * .7, -.066), (half, GRILLE))]
        front = [p for p in front if s or p.x >= -1e-9] if s else [P(0, 0, -.066), P(half * .7, 0, -.066), P(half, 0, GRILLE)]
        panels.sheet([[p + Vector((0, 0, z)) for p in front] for z in (.17, .47)], 'graphite', (0, 1, 0))


def pod(panels):
    """The dark box behind the six lamps, split by a shelf."""
    a, b = PODS
    span = np.linspace(a, b, 9)
    ceiling = lambda s: TOP(s) - .012
    back = lambda s: a + .012 + (s - a) * (b - a - .06) / (b - a)
    panels.sheet([[P(back(s), WING(s) + .016, -.085) for s in span], [P(back(s), ceiling(s) - .008, -.085) for s in span]],
                 'gloss', (.4, 1, 0))
    panels.sheet([[P(s, WING(max(s, S(.615))), -.016) for s in span], [P(back(s), WING(s) + .016, -.085) for s in span]], 'gloss', (0, 0, 1))
    panels.sheet([[P(s, TOP(s) + .004, -.010) for s in span], [P(s, ceiling(s), -.010) for s in span],
                  [P(back(s), ceiling(s) - .008, -.085) for s in span]], 'graphite', (0, 1, -.6))
    panels.sheet([[P(b, WING(b) + v * (TOP(b) - WING(b)), -.012) for v in (0, .5, 1)],
                  [P(back(b), WING(b) + .016 + v * (ceiling(b) - WING(b) - .024), -.085) for v in (0, .5, 1)]], 'graphite', (-1, 1, 0))
    shelf = lambda s: (WING(s) + TOP(s)) / 2 + .004
    section = ((-.085, .005), (-.026, .004), (-.024, 0), (-.026, -.004), (-.085, -.005))
    panels.sheet([[P(s if d > -.05 else back(s), shelf(s) + dz, d) for s in span] for d, dz in section], 'graphite', (.4, 1, 0))


def canard(panels, skin):
    stations = np.linspace(S(.76), LENGTH, 20)
    rise = curve((S(.76), .262), (S(.92), .262), (S(.99), .285), (1.19, .345), (LENGTH, .425))
    reach = curve((S(.76), .004), (S(.84), .032), (S(.95), .052), (1.2, .050), (LENGTH - .02, .040), (LENGTH, .036))
    rows = [[], [], [], [], [], []]
    for s in stations:
        z = rise(s)
        root = -.03 if s < 1.15 else np.interp(s, (1.15, LENGTH), (-.03, skin(LENGTH, .4) - .01))
        tip = max(root + .02, reach(s) + max(0, root + .01))
        for row, (d, dz) in zip(rows, ((root, .003), (tip - .004, .010), (tip, .009), (tip, .004), (tip - .004, .002), (root, -.004))):
            row.append(P(s, z + dz, d))
    panels.sheet(rows[:2], 'graphite', (-.2, -.2, 1))
    panels.sheet(rows[1:5], lambda i, j: 'yellow' if i == 1 else 'graphite', (.6, 1, 0))
    panels.sheet(rows[4:], 'gloss', (.2, .2, -1))


def build(body, swatch, skin):
    panels = Panels(swatch)
    for piece in (splitter, grille, frame, pod):
        piece(panels)
    for piece in (brow, wing, cheek, canard):
        piece(panels, skin)
    panels.join(body)
