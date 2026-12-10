"""Kissaten and greengrocer reference-pass details for shopfronts.py (shopfront-details/{kissaten,greengrocer}).

Frame: metres, Blender Z up, street front -Y, FACADE = -2.36. Wall colour is flush tiling of the wall plane itself
(3d-asset-pipeline item 35): bricks, mortar, tiles, timber boards and signs share their corners and nothing is laid a
few millimetres over another face. Brick beds are triangle strips between the joints of the courses below and above,
so a staggered head joint never ends on another course's edge (no T-junction crack); the brick round each arch
follows the arch and shares the course joints too.
"""

from math import cos, pi, sin, sqrt

from kit_geometry import _planes
from shopfront_fixtures import cladding, downpipe, gooseneck, hanging_bulb, joints, open_slab, wall_lantern
from shopfront_traditional import AWNING_BACK, AWNING_EDGE, AWNING_FRONT, AWNING_TOP
from species import ac_unit

FACADE = -2.36
METAL = "353e46"
BRICKS = ("7f3a2b", "8e4433", "6c3125", "9a4f3b", "763628")
MORTAR = "4e403a"
TILES = ("d6d1c6", "c7c1b5")
GROUT = "8f887e"
BOARDS = ("3b2b20", "2e2219", "45322a")
GROOVE = "1d1510"
LATTICE = "3e2b1f"
KISSATEN_INK = "f2c98a"
GROCER_BOARD, GROCER_INK, GROCER_FRAME = "d9a868", "2b1c12", "4a3222"
# Brighter interiors than the shared timber palette (references: lit back walls, ceiling strips, upper rooms).
BRIGHT = {"back": "dca163", "ceiling": "ffd69a", "window": "ffbf6e", "fan": "e8ad6a"}
SIGN = (2.575, 3.425, .04)  # kissaten board bottom, top and frame border: the tiled ground floor ends at its frame
ARCH_SILL, ARCH_RADIUS = 3.85, .84  # kissaten brick arches: sill height, radius (spring 1.12 m over the sill)
GROCER_WINDOW = 4.45  # greengrocer upper window sill
GROCER_FLOOR = 2.785  # top of the greengrocer shop ceiling slab, where the timber storey starts


def _edges(start, end, pitch, seam):
    """Grid edges about `pitch` apart; with a seam, a seam strip at every joint (their indices in the set)."""
    if seam:
        return joints(start, end, pitch, seam)
    count = max(1, round((end - start) / pitch))
    return [start + k * (end - start) / count for k in range(count + 1)], set()


def _emit(piece, groups, y=FACADE, light=0):
    """groups: colour -> polygons of (x, z) on the plane y, counter-clockwise seen from the street (facing -Y).
    One part per colour, every coincident corner shared."""
    for colour, polygons in groups.items():
        index, vertices, faces = {}, [], []
        for polygon in polygons:
            face = []
            for x, z in polygon:
                key = (round(x, 6), round(z, 6))
                if key not in index:
                    index[key] = len(vertices)
                    vertices.append((x, y, z))
                if not face or face[-1] != index[key]:
                    face.append(index[key])
            if len(face) > 1 and face[0] == face[-1]:
                face.pop()
            if len(face) >= 3:
                faces.append(tuple(face))
        piece.add(vertices, faces, colour, light)


def flush_sign(piece, half, low, high, front, depth, frame, board, light, border):
    """Signboard box whose street face is one flush grid: a frame ring round the board, no face laid over another."""
    open_slab(piece, -half - border, half + border, low - border, high + border, front, depth, frame)
    xs, zs = [-half - border, -half, half, half + border], [low - border, low, high, high + border]
    cladding(piece, xs, zs, front, lambda i, j: (board, light) if i == j == 1 else frame)


def _rows(bands, course):
    """Course (bottom, top) pairs: each band between consecutive `bands` heights holds whole courses."""
    rows = []
    for low, high in zip(bands, bands[1:]):
        count = max(1, round((high - low) / course))
        rows += [(low + k * (high - low) / count, low + (k + 1) * (high - low) / count) for k in range(count)]
    return rows


def _stations(left, right, offset, length, seam, cuts):
    """Course stations: both edges of every head joint (`seam` apart) plus the ends and every cut."""
    xs = {left, right, *cuts}
    x = left + offset
    while x < right:
        if all(abs(x - c) > .06 for c in (left, right, *cuts)):
            xs.update((x - seam / 2, x + seam / 2) if seam else (x,))
        x += length
    return sorted(xs)


def _strip(bottom, top, zb, zt):
    """Triangles between two station rows of one bed, left to right, every station a corner: (triangle, centre x)."""
    i = j = 0
    while i < len(bottom) - 1 or j < len(top) - 1:
        if j == len(top) - 1 or (i < len(bottom) - 1 and bottom[i + 1] <= top[j + 1]):
            yield ((bottom[i], zb), (bottom[i + 1], zb), (top[j], zt)), (bottom[i] + bottom[i + 1] + top[j]) / 3
            i += 1
        else:
            yield ((bottom[i], zb), (top[j + 1], zt), (top[j], zt)), (bottom[i] + top[j] + top[j + 1]) / 3
            j += 1


def _spandrels(hole, za, zb, below, above, segments):
    """Wall round an arch from za to zb (za at or over the spring): the rectangle x0..x1 less the arch, as one or two
    polygons. `below`/`above` are the course stations its bottom and top edges carry for the faces next to them."""
    x0, x1, _, _, xc, spring, radius = hole
    crown = spring + radius
    half = lambda z: sqrt(max(0., radius * radius - (z - spring) ** 2))
    within = lambda xs, a, b: [x for x in xs if a + 1e-6 < x < b - 1e-6]
    arc = [(xc + radius * cos(k * pi / segments), spring + radius * sin(k * pi / segments)) for k in range(1, segments)]
    top_edge = [(x, zb) for x in [x1, *reversed(within(above, x0, x1)), x0]]
    if za >= crown - 1e-6:
        return [[(x, za) for x in [x0, *within(below, x0, x1), x1]] + top_edge]
    left_a, right_a = xc - half(za), xc + half(za)
    span = lambda p: za + 1e-6 < p[1] < min(zb, crown) - 1e-6
    rising = sorted((p for p in arc if p[0] < xc - 1e-6 and span(p)), key=lambda p: p[1])
    falling = sorted((p for p in arc if p[0] > xc + 1e-6 and span(p)), key=lambda p: -p[1])
    start = [(x, za) for x in [x0, *within(below, x0, left_a), left_a]]
    finish = [(x, za) for x in [right_a, *within(below, right_a, x1), x1]]
    if zb > crown + 1e-6:
        return [start + rising + [(xc, crown)] + falling + finish + top_edge]
    left_b, right_b = xc - half(zb), xc + half(zb)
    left = start + rising + [(x, zb) for x in [left_b, *reversed(within(above, x0, left_b)), x0]]
    right = finish + [(x, zb) for x in [x1, *reversed(within(above, right_b, x1)), right_b]] + falling
    return [left, right]


def brickwork(piece, left, right, bands, holes, medium):
    """Staggered running bond on the facade plane over the `bands` heights. holes: (x0, x1, z0, z1, xc, spring,
    radius) with z0, z1 and the spring on band lines; over the spring the brick closes round the arch."""
    length, course, bed, seam = (.95, .43, .035, 0) if medium else (.6, .26, .03, .024)
    segments = 6 if medium else 10
    rows = _rows(bands, course)
    cuts = [[h for h in holes if h[2] - 1e-6 <= low and high <= h[3] + 1e-6] for low, high in rows]
    stations = [_stations(left, right, (j % 2) * length / 2, length, seam,
                          [x for h in cuts[j] + (cuts[j + 1] if j + 1 < len(rows) else []) for x in h[:2]])
                for j in range(len(rows))]
    groups = {}
    for j, (low, high) in enumerate(rows):
        own, below = stations[j], stations[j - 1] if j else stations[j]
        inside = lambda x: any(h[0] < x < h[1] for h in cuts[j])
        for tri, centre in _strip(below, own, low, low + bed):
            if not inside(centre):
                groups.setdefault(MORTAR, []).append(tri)
        brick = 0
        for a, b in zip(own, own[1:]):
            if inside((a + b) / 2):
                continue
            if seam and abs(b - a - seam) < 1e-6:
                colour = MORTAR
            else:
                colour = BRICKS[(brick * 7 + j * 3 + (brick * j) % 4) % len(BRICKS)]
                brick += 1
            groups.setdefault(colour, []).append(((a, low + bed), (b, low + bed), (b, high), (a, high)))
        for hole in cuts[j]:
            if high <= hole[5] + 1e-6:
                continue
            assert low >= hole[5] - 1e-6, "the arch springs on a course line"
            groups.setdefault(MORTAR, []).extend(_spandrels(hole, low, low + bed, below, [], segments))
            groups.setdefault(BRICKS[j % len(BRICKS)], []).extend(_spandrels(hole, low + bed, high, [], own, segments))
    _emit(piece, groups)


def tiles(piece, left, right, bottom, top, cuts_x, cuts_z, holes, medium):
    """Light tile grid on the facade plane; cells inside a hole (x0, x1, z0, z1) are left open."""
    pitch, seam = (.62, 0) if medium else (.3, .022)
    xs, xseams = _edges(left, right, pitch, seam)
    zs, zseams = _edges(bottom, top, pitch, seam)
    grout_x = [(xs[k], xs[k + 1]) for k in xseams]
    grout_z = [(zs[k], zs[k + 1]) for k in zseams]
    xs = sorted({*xs, *(x for x in cuts_x if left < x < right)})
    zs = sorted({*zs, *(z for z in cuts_z if bottom < z < top)})
    groups = {}
    for z0, z1 in zip(zs, zs[1:]):
        zc = (z0 + z1) / 2
        for x0, x1 in zip(xs, xs[1:]):
            xc = (x0 + x1) / 2
            if any(h[0] < xc < h[1] and h[2] < zc < h[3] for h in holes):
                continue
            if any(a < xc < b for a, b in grout_x) or any(a < zc < b for a, b in grout_z):
                colour = GROUT
            else:
                u, v = int((xc - left) / pitch), int((zc - bottom) / pitch)
                colour = TILES[(u + v) % 2 if medium else int((u * 5 + v * 3) % 7 == 0)]
            groups.setdefault(colour, []).append(((x0, z0), (x1, z0), (x1, z1), (x0, z1)))
    _emit(piece, groups)


def kissaten_front(piece, width, h, wall, color, openings, letter, medium):
    """Tiled ground floor (piers and the band round the shopfront and sign) under a red-brown brick storey with
    two arched windows; a dark 珈琲 board with glowing lettering, lamps over it and a lantern by the door.
    openings: the (left, right) x spans of the ground-floor openings, .168 to 2.48 m."""
    side, inner = width / 2, width / 2 - .22
    low, high, border = SIGN
    half = width * .37
    sign_top = high + border
    spans = sorted({-inner, inner, *(x for span in openings for x in span)})
    for a, b in zip(spans, spans[1:]):
        if not any(o[0] <= (a + b) / 2 <= o[1] for o in openings):
            open_slab(piece, a, b, .168, 2.48, FACADE, .2, wall)
    open_slab(piece, -inner, inner, 2.48, h, FACADE, .2, wall)
    ground = [(a, b, .168, 2.48) for a, b in openings] + [(-half - border, half + border, low - border, sign_top)]
    tiles(piece, -side, side, .168, sign_top, [x for a, b in openings for x in (a, b)] + [-half - border, half + border],
          [2.48, low - border], ground, medium)
    spring = ARCH_SILL + 1.12
    crown = spring + ARCH_RADIUS + .11
    arches = [(x - ARCH_RADIUS, x + ARCH_RADIUS, ARCH_SILL, crown, x, spring, ARCH_RADIUS)
              for x in (-width * .23, width * .23)]
    brickwork(piece, -side, side, [sign_top, ARCH_SILL, spring, crown, h], arches, medium)
    piece.box((0, FACADE - .033, sign_top), (width, .055, .075), "8c8378")
    flush_sign(piece, half, low, high, -2.61, .25, METAL, color, 0, border)
    letter("珈琲", 0, -2.626, (low + high) / 2, half * 2 * .67, .65, KISSATEN_INK, 1)
    for x in (-1.2, 1.2):
        gooseneck(piece, x, FACADE, sign_top + .2, reach=.5, drop=.12, medium=medium)
    wall_lantern(piece, -2.64, FACADE, 1.9, medium=medium)


def boards(piece, left, right, bottom, top, span, cuts, medium):
    """Dark vertical timber boards on the facade plane, on the board grid of the whole `span` (x0, x1)."""
    pitch, seam = (.26, 0) if medium else (.19, .016)
    edges, seams = _edges(*span, pitch, seam)
    grooves = [(edges[k], edges[k + 1]) for k in seams]
    xs = sorted({left, right, *(x for x in (*edges, *cuts) if left < x < right)})

    def colour_of(i, j):
        xc = (xs[i] + xs[i + 1]) / 2
        if any(a < xc < b for a, b in grooves):
            return GROOVE
        return BOARDS[int((xc - span[0]) / pitch) % len(BOARDS)]

    cladding(piece, xs, [bottom, top], FACADE, colour_of)


def lattice(piece, x, y, z, width, medium):
    """Wooden balcony lattice in front of the upper window: two rails, end posts and close vertical slats."""
    for rail in (z + .05, z + .62):
        piece.box((x, y, rail), (width, .07, .07), LATTICE)
    for edge in (-1, 1):
        piece.box((x + edge * (width / 2 - .04), y, z + .34), (.08, .08, .64), LATTICE, caps=False)
    count = 12 if medium else 30
    for i in range(count):
        u = x - width / 2 + .1 + (i + .5) * (width - .2) / count
        # One street-facing quad per slat: Blender drops a strap's reversed twin, which can leave only its back.
        piece.add([(u - .02, y - .036, z + .085), (u + .02, y - .036, z + .085),
                   (u + .02, y - .036, z + .585), (u - .02, y - .036, z + .585)], [(0, 1, 2, 3)], LATTICE)


def grocer_upper(piece, width, h, wall, medium):
    """Timber upper storey: one slab closed by flush dark boards round the window, a balcony and wooden lattice.
    Returns the window (x0, x1, z0, z1) for the caller's shared `opening`."""
    side = width / 2
    window = (-width * .345, width * .345, GROCER_WINDOW, GROCER_WINDOW + 1.31)
    open_slab(piece, -(side - .22), side - .22, GROCER_FLOOR, h, FACADE, .18, wall)
    span, cuts = (-side, side), window[:2]
    boards(piece, -side, side, GROCER_FLOOR, window[2], span, cuts, medium)
    boards(piece, -side, window[0], window[2], window[3], span, cuts, medium)
    boards(piece, window[1], side, window[2], window[3], span, cuts, medium)
    boards(piece, -side, side, window[3], h, span, cuts, medium)
    piece.box((0, -2.64, window[2] - .09), (width * .74, .54, .16), wall)
    lattice(piece, 0, -2.86, window[2] - .01, width * .74, medium)
    return window


def side_ac(piece, x, y, z):
    """species.ac_unit turned to face +X off the right side wall at x, centred on y, on two wall brackets."""
    first_vertex, first_part = len(piece.vertices), len(piece.parts)
    ac_unit(piece, at=(0, 0, z), depth=.24, pipe=1.0)  # its fan discs reach .23 past the body: stays in x 4.2
    for i in range(first_vertex, len(piece.vertices)):
        u, v, w = piece.vertices[i]
        piece.vertices[i] = (x - v, y + u, w)
    for k in range(first_part, len(piece.parts)):
        first, count, planes = piece.parts[k]
        if planes is not None:
            piece.parts[k] = (first, count, _planes(piece.vertices, piece.faces[first:first + count]))
    for dy in (-.27, .27):
        piece.beam((x, y + dy, z - .02), (x + .32, y + dy, z - .02), .05, METAL)


def grocer_front(piece, width, h, letter, medium):
    """Large warm-lit 八百屋 board over the awning, bulbs over both produce stands, corner downpipes, side AC."""
    half = width * .30
    flush_sign(piece, half, 3.20, 4.20, -2.62, .26, GROCER_FRAME, GROCER_BOARD, 1, .05)
    letter("八百屋", 0, -2.636, 3.70, half * 2 * .76, .80, GROCER_INK, 0)
    y = -2.75
    under = AWNING_EDGE - .073 + (y - AWNING_FRONT) * (AWNING_TOP - AWNING_EDGE) / (AWNING_BACK - AWNING_FRONT)
    for stand in (-width * .27, width * .27):
        for dx in ((0,) if medium else (-.5, .5)):
            hanging_bulb(piece, stand + dx, y, under, drop=.5, medium=medium)
    for x in (-width / 2 + .12, width / 2 - .12):
        downpipe(piece, x, FACADE, .168, h - .05, medium=medium)
    if not medium:
        side_ac(piece, width / 2, -.8, 4.6)
