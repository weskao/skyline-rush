"""Six metre-scale Tokyo storefronts. Blender front −Y becomes glTF front +Z."""

from math import cos, pi, sin

from shopfront_bakery import bakery_upper, landing_lanterns
from shopfront_bookshop import bookshop_upper
from shopfront_cafe_grocer import ARCH_SILL, BRIGHT, GROCER_FLOOR, grocer_front, grocer_upper, kissaten_front
from shopfront_fixtures import cladding, downpipe, gooseneck, joints, open_slab
from shopfront_traditional import bakery_display, bakery_landings, bookshop_front, produce, traditional_awning
from species import ac_unit


FRAME = "272a2c"
WOOD = "513629"
METAL = "353e46"
ROOF = "293b50"
WARM = "e9a95e"
FLOOR = "62594f"
FACADE = -2.36

# Kissaten and greengrocer follow their reference sheets: their facades are flush cladding over open slabs
# (shopfront_cafe_grocer.py) and their interiors use its brighter palette.
CAFE_GROCER = {"kissaten", "greengrocer"}
KISSATEN_SIDE = (2.05, .8)  # side opening centre and width beside the kissaten door, leaving tiled piers

# Width, roof spring height, wall and fascia palette. Keep all details inside
# the existing placement box, including the bakery escape stair.
MODELS = {
    "konbini": (6.2, 7.58, "3d4f61", "1b57aa", "コンビニ"),
    "pharmacy": (6.55, 6.3, "d9dde3", "214e91", "薬局"),
    "kissaten": (6.10, 6.35, "744237", "392b24", "珈琲"),
    "greengrocer": (7.40, 6.05, "524034", "346258", "八百屋"),
    "bookshop": (5.90, 5.05, "756e64", "75443a", "古本"),
    "bakery": (5.35, 7.45, "727681", "79423b", "パン"),
}

# Flush-clad walls (front and sides): seam colour, seam width, High pitch (across, up) on the front and on the
# sides. Medium: front pitch x3, sides vertical seams only at x2, with no slab. Konbini: dark
# steel panels; pharmacy: white tile with grey grout.
CLAD = {
    "konbini": ("5b6b7c", .03, (1.05, 1.25), (1.25, 1.25)),
    "pharmacy": ("8b929c", .022, (.55, .5), (.95, .9)),
}
# Lightbox faces and their own ink colours (used nowhere else in front of the sign).
BOARD = {"konbini": "f4f8fc", "pharmacy": "f6f7fb"}
INK = {"konbini": "1240c8", "pharmacy": "1238b0"}
BRIGHT_GOODS = ("b9d3e8", "e58f74", "a6cf84", "f5d99a", "dcaecb", "fff2d0")


def grid_lines(start, end, pitch, seam, cuts):
    """One wall's shared grid: joint edges plus every panel and opening edge (`cuts`), so the panels of the wall
    meet on common corners. Returns (lines, seam bands)."""
    edges, strips = joints(start, end, pitch, seam)
    lines = []
    for value in sorted((*edges, *cuts)):
        if not lines or value - lines[-1] > 1e-4:
            lines.append(value)
    return lines, [(edges[i], edges[i + 1]) for i in strips]


def clad_panel(piece, grid, left, right, bottom, top, wall, seam, depth=.18):
    """One wall panel on the plane y = FACADE: an open slab (none when `depth` is 0) closed by its slice of the
    wall's flush grid."""
    (us, u_bands), (zs, z_bands) = grid
    xs = [u for u in us if left - 1e-4 <= u <= right + 1e-4]
    hs = [z for z in zs if bottom - 1e-4 <= z <= top + 1e-4]
    if depth:
        open_slab(piece, xs[0], xs[-1], hs[0], hs[-1], FACADE, depth, wall)

    def colour_of(i, j):
        u, z = (xs[i] + xs[i + 1]) / 2, (hs[j] + hs[j + 1]) / 2
        return seam if any(a < u < b for a, b in u_bands) or any(a < z < b for a, b in z_bands) else wall

    cladding(piece, xs, hs, FACADE, colour_of)


class Turned:
    """The piece turned a quarter about Z, so builders facing -Y on y = FACADE build a side wall on x = side *
    width / 2 facing +X (side 1) or -X (side -1); u runs along y (side 1) or -y (side -1)."""

    def __init__(self, piece, side, width):
        self.piece, self.side, self.shift = piece, side, -width / 2 - FACADE

    def add(self, vertices, faces, color, light=0):
        s, d = self.side, self.shift
        self.piece.add([(-s * (y + d), s * x, z) for x, y, z in vertices], faces, color, light)


def face(piece, x, y, z, width, height, color, light=0):
    v = [(x - width / 2, y, z - height / 2), (x + width / 2, y, z - height / 2),
         (x + width / 2, y, z + height / 2), (x - width / 2, y, z + height / 2)]
    piece.add(v, [(0, 1, 2, 3)], color, light)


def cabinet(piece, x, y, width, height, medium, *, cooler=False, books=False, contents=None):
    frame = METAL if cooler else WOOD
    contents = contents or (("a9c7bb", "cf6e52", "8fa96c", "eccb8e", "b08d8e", "f7dca5") if books
                            else ("8ba59e", "a15441", "6e8453", "caac78", "84696a", "dfc18e"))
    if medium:
        face(piece, x, y + .159, .17 + height / 2, width, height, frame)
    else:
        piece.box((x, y + .25, .17 + height / 2), (width, .18, height), frame)
    levels, columns = (3, 4) if medium else (4, 7)
    for row in range(levels):
        z = .25 + row * (height - .17) / levels
        if medium:
            face(piece, x, y - .21, z, width, .075, frame)
        else:
            # The cabinet sides and back already enclose the ends of this shelf.
            l, r = x - width / 2, x + width / 2
            f, b = y - .21, y + .21
            vertices = [(u, v, z + h) for h in (-.035, .035)
                        for u, v in ((l, f), (r, f), (r, b), (l, b))]
            piece.add(vertices, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4)], frame)
        cell = width / columns
        for col in range(columns):
            h = .17 + .035 * ((col + 2 * row) % 4)
            color = contents[(row * 3 + col) % len(contents)]
            face(piece, x - width / 2 + (col + .5) * cell, y - .13, z + h / 2 + .04,
                 cell * (.92 if books else .8), h, color, 1)
        if cooler:
            face(piece, x, y - .21, z + .045, width, .023, "c2def0", 1)
    if not medium:
        for edge in (-1, 1):
            piece.box((x + edge * (width - .07) / 2, y, .17 + height / 2), (.07, .42, height), frame)


def opening(piece, x, y, low, width, high, medium, *, tint=None, timber=False, door=False, furnished=False):
    frame = WOOD if timber else FRAME
    height = high - low
    if medium:
        for edge in (-1, 1):
            face(piece, x + edge * width / 2, y - .105, (low + high) / 2, .09, height + .08, frame)
        for z in (low, high):
            face(piece, x, y - .105, z, width - .09, .09, frame)
    else:
        for side in (-1, 1):
            piece.box((x + side * width / 2, y, (low + high) / 2), (.09, .22, height + .08), frame)
        for z in (low, high):
            piece.box((x, y, z), (width, .22, .09), frame)
    if tint:
        if furnished:
            for col, shade in enumerate((tint, "bd905f", "826952", "aa7e55")):
                face(piece, x + (col - 1.5) * width / 4, y + .24, (low + high) / 2, width / 4, height, shade, 1)
        else:
            face(piece, x, y + .24, (low + high) / 2, width, height, tint, 1)
        piece.box((x, y - .055, low - .03), (width + .24, .34, .095), frame)
        for col in (-1, 0, 1):
            face(piece, x + col * width / 4, y - .116, (low + high) / 2, .045, height, frame)
        if not medium:
            face(piece, x - width * .247, y + .08, high - .09, width * .475, .052, "f3dcaa", 1)
            for row in range(8 if not timber else 2):
                face(piece, x + width * .21, y + .1, high - (row + 1) * height * .09,
                     width * .49, .032, "624c3e")
            if furnished:
                for edge in (-1, 1):
                    curtain_x = x + edge * width * .45
                    curtain = [(curtain_x + edge * width * u, y + v, low + z * height)
                               for u, v, z in ((-.06, .13, 0), (.05, .13, 0), (.05, .14, 1), (-.035, .14, 1))]
                    piece.add(curtain, [(0, 1, 2, 3) if edge == 1 else (3, 2, 1, 0)], "927761")
                for offset in (-.31, .31):
                    planter = x + width * offset
                    face(piece, planter, y + .098, low + .10, .19, .14, "765343")
                    leaves = [(planter - .17, y + .10, low + .34), (planter, y + .10, low + .15),
                              (planter + .17, y + .10, low + .31), (planter + .03, y + .10, low + .40)]
                    piece.add(leaves, [(0, 1, 2, 3)], "75805a")
            else:
                face(piece, x - width * .28, y + .15, low + height * .22, width * .19, height * .34, "865e40")
    if door:
        piece.box((x + width / 2 - .028, y - .123, low + height * .42), (.052, .104, .25), "a28459")
        if timber:
            piece.box((x, y, low + .31), (width, .17, .59), frame)
            face(piece, x, y - .09, low + .31, width * .72, .37, "684631")


def surface_grid(piece, left, right, start, end, kind, medium):
    # Thin seams and coloured faces define the material without a runtime texture.
    width = right - left
    center = (left + right) / 2
    zlo, zhi = start, end
    if kind == "greengrocer":
        columns, rows, seam = (11 if medium else 32), 2, "342a25"
    elif kind == "pharmacy":
        columns, rows = (10, 6) if medium else (24, 13)
        seam = "727e8e"
    elif kind == "kissaten":
        columns, rows = (7, 5) if medium else (13, 12)
        seam = "4b302c"
    else:
        columns, rows = (4, 3) if medium else (7, 6)
        seam = "333d46" if kind == "konbini" else "545252"
    y = FACADE - .006
    columns = max(1, round(columns * width / 6))
    rows = max(1, round(rows * (zhi - zlo) / 2.6))
    for row in range(1, rows):
        face(piece, center, y, zlo + row * (zhi - zlo) / rows, width, .017, seam)
    for col in range(1, columns):
        x = left + col * width / columns
        if kind != "kissaten":
            face(piece, x, y, (zlo + zhi) / 2, .017, zhi - zlo, seam)
        else:
            for row in range(rows):
                h = (zhi - zlo) / rows
                face(piece, x - (row % 2) * width / columns / 2, y, zlo + (row + .5) * h, .016, h, seam)


def arched_windows(piece, width, bottom, wall, medium):
    # The brick arch is a ring around a recessed warm opening.
    for x in (-width * .23, width * .23):
        radius, spring = .84, bottom + 1.12
        segments = 6 if medium else 10
        opening(piece, x, FACADE - .05, bottom, 2 * radius, spring, medium, tint=BRIGHT["window"], timber=True,
                furnished=True)
        angles = [i * pi / segments for i in range(segments + 1)]
        for i, (a, b) in enumerate(zip(angles, angles[1:])):
            # The brick round the arch is part of the flush brickwork (shopfront_cafe_grocer.brickwork).
            for r1, r2, shade, y, light in (
                (0, radius, BRIGHT["fan"], FACADE + .11, 1),
                (radius - .055, radius + .038, FRAME, FACADE - .145, 0),
                (radius + .04, radius + .21, ("864f40", "91584a")[i % 2], FACADE - .042, 0),
            ):
                arc = [(x + r * cos(t), y, spring + r * sin(t)) for r, t in
                       ((r1, a), (r2, a), (r2, b), (r1, b))]
                piece.add(arc[:3] if r1 == 0 else arc, [(0, 1, 2) if r1 == 0 else (0, 1, 2, 3)], shade, light)
        face(piece, x, FACADE - .15, spring + .39, .07, .78, FRAME)


def roof(piece, width, h, pitched, medium):
    left, right = -width / 2 - .16, width / 2 + .16
    if pitched:
        section = [(-2.58, h - .04), (2.70, h - .04), (2.70, h + .05), (.06, h + .75), (-2.58, h + .05)]
        piece.extrude(section, left, right, ROOF, axis="x")
        piece.box((0, .06, h + .81), (right - left, .19, .145), "384b60")
        if medium:
            return
        # Fold the roof skin itself into the raised ribs, with no hidden beam undersides.
        columns = round(width / .34)
        rib = (right - left) / columns
        for edge in (-2.58, 2.70):
            for i in range(columns):
                x = left + i * rib
                v = [(x + u * rib, y, z + crest) for y, z in ((edge, h + .102), (.06, h + .802))
                     for u, crest in ((0, 0), (.29, .063), (1, 0))]
                v += [(x, edge, h + .04), (x + rib, edge, h + .04)]
                polygons = [(0, 1, 4, 3), (1, 2, 5, 4), (6, 7, 2, 1, 0)]
                if edge > 0:
                    polygons = [polygon[::-1] for polygon in polygons]
                piece.add(v, polygons, ("36495e", "405369", "3c4b60")[i % 3])
    else:
        piece.box((0, .12, h), (width + .13, 5.15, .17), ROOF)
        for y in (-2.39, 2.59):
            piece.box((0, y, h + .13), (width + .1, .13, .15), METAL)
        for x in (-width / 2, width / 2):
            piece.box((x, .10, h + .13), (.12, 4.94, .15), METAL)
        piece.box((-width * .24, .85, h + .29), (1.04, .68, .42), "64707b")
        if not medium:
            for i in range(6):
                face(piece, -width * .24, .506, h + .15 + i * .051, .89, .025, FRAME)


def side_panel(piece, side, x, y, z, width, height, color, light=0):
    vertices = [(x, y - width / 2, z - height / 2), (x, y + width / 2, z - height / 2),
                (x, y + width / 2, z + height / 2), (x, y - width / 2, z + height / 2)]
    piece.add(vertices, [(0, 1, 2, 3) if side == 1 else (3, 2, 1, 0)], color, light)


def side_wall(piece, side, width, h, wall, recessed, medium, kind=None, *, clad=False):
    """clad: the street end of the wall is left open where the facade cladding closes it."""
    x = side * (width / 2 - .11)
    if not recessed:
        if clad:
            piece.box((x, .10, (GROCER_FLOOR + .17) / 2), (.22, 4.92, GROCER_FLOOR - .17), wall)
            open_slab(piece, x - .11, x + .11, GROCER_FLOOR, h, -2.36, 4.92, wall)
            return
        piece.box((x, .10, (h + .17) / 2), (.22, 4.92, h - .17), wall)
        return
    low, high = 3.87, 4.57
    for y0, y1, z0, z1 in ((-2.36, 2.56, .17, low), (-2.36, 2.56, high, h),
                           (-2.36, -.12, low, high), (.97, 2.56, low, high)):
        if kind in CLAD:
            # Flush grid from behind the front slab back; the front slab's end shows as the corner.
            seam, gap, _, (pu, pz) = CLAD[kind]
            # Medium: vertical seams only, at twice the pitch.
            across, up = (2, 1e3) if medium else (1, 1)
            start = FACADE + .18
            span = sorted(side * y for y in (start, 2.56))
            grid = (grid_lines(*span, pu * across, gap, [side * y for y in (-.12, .97)]),
                    grid_lines(.17, h, pz * up, gap, (low, high)))
            u0, u1 = sorted(side * y for y in (max(y0, start), y1))
            clad_panel(Turned(piece, side, width), grid, u0, u1, z0, z1, wall, seam, 0 if medium else .22)
        elif medium:
            side_panel(piece, side, x + side * .11, (y0 + y1) / 2, (z0 + z1) / 2, y1 - y0, z1 - z0, wall)
        elif clad and y0 == -2.36:
            open_slab(piece, x - .11, x + .11, z0, z1, y0, y1 - y0, wall)
        else:
            piece.box((x, (y0 + y1) / 2, (z0 + z1) / 2), (.22, y1 - y0, z1 - z0), wall)
    side_panel(piece, side, x, .425, 4.22, 1.09, .70, FRAME)
    side_panel(piece, side, x + side * .039, .425, 4.22, .91, .55, "bb936a", 1)
    piece.box((x + side * .076, .425, 4.22), (.076, .052, .62), FRAME, caps=False)
    piece.box((x + side * .082, .425, low + .023), (.21, 1.19, .084), METAL)


def utilities(piece, width, h, wall, kind, medium, recessed):
    x = width / 2 - .15
    pipe = kind not in {"greengrocer", "bookshop"}  # these two have their own downpipes at both corners
    if pipe:
        piece.cylinder(x, FACADE - .14, .18, .070, h - .06, METAL, sides=6)
    rear = 2.58
    piece.box((-x + .42, rear + .029, 1.12), (.98, .075, 1.92), FRAME)
    piece.box((-x + .73, rear + .086, 1.07), (.080, .053, .095), "927b65")
    piece.box((-x + .42, rear + .061, 2.22), (.30, .17, .14), WARM, 1)
    piece.box((x - .44, rear + .03, 1.05), (.67, .14, .66), METAL)
    if medium:
        return
    if pipe:
        piece.beam((x, FACADE - .14, h - .1), (x, FACADE + .1, h + .06), .12, METAL)
        for z in (1.2, 2.6, 4.1, h - .35):
            piece.cylinder(x, FACADE - .14, z, .094, .08, "69737b", sides=6)
    # The pharmacy's tall lightbox fills this corner, the kissaten's sign and arches fill that wall;
    # the konbini unit sits beside the first upper window.
    ax, az = x - .56, 4.0 if kind == "konbini" else 3.65
    if kind not in {"pharmacy", "kissaten"}:
        piece.box((ax, FACADE - .12, az), (.73, .39, .54), "85898c")
        piece.box((ax, FACADE - .32, az), (.53, .023, .37), FRAME)
        for i in range(6):
            face(piece, ax, FACADE - .338, az - .15 + i * .058, .50, .018, "8d9495")
        for dx in (-.24, .24):
            piece.beam((ax + dx, FACADE - .32, az - .27), (ax + dx, FACADE, az - .49), .062, METAL)
    for side in () if kind in CLAD else (-1, 1):
        sx = side * (width / 2 + .002)
        seam = "727e8e" if kind == "pharmacy" else "413b3b"
        rows = 14 if kind == "pharmacy" else 0 if kind in {"bookshop", "bakery"} else 4
        for row in range(rows):
            z = .44 + (row + 1) * (h - .77) / rows
            for a, b in ((-2.36, -.12), (.97, 2.52)) if 3.87 < z < 4.57 else ((-2.36, 2.52),):
                piece.add([(sx, a, z), (sx, b, z), (sx, b, z + .015), (sx, a, z + .015)],
                          [(0, 1, 2, 3) if side == 1 else (3, 2, 1, 0)], seam)
        if not recessed:
            side_panel(piece, side, sx + side * .012, .425, 4.22, .93, .56, "916a45", 1)


def lightbox(piece, kind, width, color, text, letter):
    """Konbini/pharmacy lit sign: an open steel box reaching the wall, closed by one flush grid (rim, lit face and
    its blue stripes or cross: no face laid over another), the lettering in its own ink in front."""
    rim = .04
    if kind == "konbini":
        front, z, w, tall = -2.605, 3.0, width * .93, .86
    else:
        front, z, w, tall = -2.705, 3.745, width * .90, 1.05
    left, right, bottom, top = -w / 2, w / 2, z - tall / 2, z + tall / 2
    if kind == "konbini":
        # A stripe along the top and bottom that widens under the two wings beside the white text panel.
        band = w * .24
        xs = [left - rim, left, left + band, right - band, right, right + rim]
        zs = [bottom - rim, bottom, bottom + .09, bottom + .30, top - .07, top, top + rim]

        def paint(i, j):
            return color if j in (1, 4) or (j == 2 and i != 2) else BOARD[kind]

        ink = (0, (bottom + .09 + top - .07) / 2, w - 2 * band - .2, .57)
    else:
        cx, arm, bar = left + w * .2, .39, .13
        xs = [left - rim, left, cx - arm, cx - bar, cx + bar, cx + arm, right, right + rim]
        zs = [bottom - rim, bottom, z - arm, z - bar, z + bar, z + arm, top, top + rim]

        def paint(i, j):
            return color if (i == 3 and 2 <= j <= 4) or (j == 3 and 2 <= i <= 4) else BOARD[kind]

        ink = (.55, z, 3.2, .84)
    last_i, last_j = len(xs) - 2, len(zs) - 2
    open_slab(piece, xs[0], xs[-1], zs[0], zs[-1], front, FACADE - front, METAL)
    cladding(piece, xs, zs, front,
             lambda i, j: METAL if i in (0, last_i) or j in (0, last_j) else (paint(i, j), 1))
    x, ink_z, ink_w, ink_h = ink
    letter(text, x, front - .016, ink_z, ink_w, ink_h, INK[kind], 1)


def pharmacy_awning(piece, width, color):
    profile = [(-3.28, 2.62), (-2.36, 3.09), (-2.36, 3.17), (-3.28, 2.72)]
    piece.extrude(profile, -width / 2, width / 2, color, axis="x")
    for x in (-width / 2 + .11, width / 2 - .11):
        piece.beam((x, -3.25, 2.61), (x, FACADE, 2.47), .065, METAL)


def guard(piece, x, y, z, width, medium):
    piece.box((x, y, z + .66), (width, .06, .065), METAL)
    for i in range(5 if medium else 13):
        count = 4 if medium else 12
        dx = (i / count - .5) * width
        if medium:
            face(piece, x + dx, y, z + .32, .042, .67, METAL)
        else:
            piece.box((x + dx, y, z + .32), (.035, .042, .67), METAL, caps=False)


def stair(piece, edge, medium, roof):
    outer, inner = edge + 1.19, edge + .14
    for level in range(2):
        y0, y1, z0 = (-2.11, 1.71, .18) if level == 0 else (1.71, -2.11, 3.03)
        end = z0 + 2.85
        steps = [(y0, z0), (y1, end)]
        if not medium:
            step = (y1 - y0) / 12
            steps = [(y0, z0)]
            for k in range(12):
                z = z0 + (k + 1) * 2.85 / 12
                steps.extend([(y0 + k * step, z), (y0 + (k + 1) * step, z)])
        piece.extrude(steps + [(y1, end - .19), (y0, z0 - .13)], inner, outer, METAL, axis="x")
        landing = y1 + (.30 if y1 > 0 else -.28)
        piece.box(((edge + outer) / 2, landing, end - .055), (outer - edge, .62, .11), METAL)
        start, finish = (outer, y0, z0 + .68), (outer, y1, end + .68)
        if medium:
            piece.strap(start, finish, .072, (1, 0, 0), METAL)
        else:
            piece.beam(start, finish, .058, METAL)
        posts = 3 if medium else 5
        for i in range(posts):
            t = i / (posts - 1)
            y, z = y0 + t * (y1 - y0), z0 + t * 2.85
            if medium:
                piece.strap((outer, y, z), (outer, y, z + .69), .061, (1, 0, 0), METAL)
            else:
                piece.box((outer, y, z + .34), (.043, .043, .70), METAL, caps=False)
        far_end = landing + (.28 if y1 > 0 else -.28)
        piece.box(((edge + outer) / 2, far_end, end + .66), (outer - edge, .06, .065), METAL)
        if not medium:
            piece.box(((edge + outer) / 2, far_end, end + .34), (.043, .043, .68), METAL, caps=False)
        door = min(1.82, roof - .1 - end)
        if medium:
            side_panel(piece, 1, outer, landing, end / 2, .11, end, METAL)
            side_panel(piece, 1, edge + .022, landing, end + .02 + door / 2, .51, door, FRAME)
        else:
            piece.box((outer, landing, end / 2), (.093, .093, end), METAL)
            piece.box((edge - .022, landing, end + .02 + door / 2), (.09, .51, door), FRAME)


def frontage(piece, kind, width, color, medium):
    timber = kind in {"kissaten", "greengrocer", "bookshop", "bakery"}
    front, trim = FACADE - .08, WOOD if timber else FRAME
    inset, side_width = KISSATEN_SIDE if kind == "kissaten" else (width * .38, width * .22)
    modern = kind in {"konbini", "pharmacy"}
    for x in (-inset, inset):
        opening(piece, x, front, .18, side_width, 2.48, medium, timber=timber)
        if timber and kind != "greengrocer":
            face(piece, x, front - .054, .42, side_width, .46, WOOD)
        if modern:
            face(piece, x, front + .033, .29, width * .204, .15, "53616a")
            face(piece, x, front + .033, 1.41, width * .204, .046, "798c9a")
    opening(piece, 0, front + (.18 if kind == "kissaten" else 0), .18, width * .49, 2.48,
            medium, timber=timber, door=timber and kind != "greengrocer")
    piece.box((0, front, 2.14), (width - .47, .16, .071), trim)
    # The konbini interior is cool white, the pharmacy warm white, the cafe and grocer use the brighter palette,
    # the bookshop and bakery their own warm strips.
    concrete = kind in {"bookshop", "bakery"}
    ceiling = {"konbini": "eef6ff"}.get(
        kind, BRIGHT["ceiling"] if kind in CAFE_GROCER else "f8cb8a" if concrete else WARM if timber else "fff0cb")
    for x in (-width * .29, 0, width * .29):
        piece.box((x, -1.74, 2.565), (.70, .38, .043), ceiling, 1)
        if not medium:
            own = kind == "konbini" or kind in CAFE_GROCER or concrete
            piece.box((x, -.83, 2.565), (.60, .25, .043), ceiling if own else WARM, 1)
    back = {"konbini": "e4eef4", "pharmacy": "f3e2c8"}.get(
        kind, BRIGHT["back"] if kind in CAFE_GROCER else "c99058" if concrete else "a6754a" if timber else "c09b76")
    face(piece, 0, -.12, 1.39, width - .39, 2.42, back, 1)
    goods = BRIGHT_GOODS if modern else None
    if modern:
        # The glass is represented by its frame, kickplates and reflected edge.
        # An open aperture keeps the store aisle visible without another blend pass.
        for x in (-.21, .21):
            piece.box((x, front + .05, 1.25), (.055, .085, 2.10), FRAME, caps=False)
            piece.box((x, front - .027, 1.14), (.040, .075, .42), "91a0a7")
        piece.box((0, -1.13, .186), (width - .95, 2.39, .052), "b58e64")
        if not medium:
            for x in (-width * .20, width * .20):
                face(piece, x, -1.12, 2.28, .68, .051, "cbb298", 1)
    if kind == "greengrocer":
        for x in (-width * .27, width * .27):
            produce(piece, x, width * .32, medium)
            cabinet(piece, x, -.46, width * .28, 1.94, medium)
    elif kind == "kissaten":
        piece.box((-.93, -1.16, .58), (2.44, .51, .80), WOOD)
        piece.box((-.93, -1.16, 1.01), (2.53, .65, .07), "ae8059")
        cabinet(piece, .72, -.55, 1.61, 1.73, medium)
        for x in (-1.8, -1.12, -.45):
            piece.cylinder(x, -1.65, .17, .058, .49, METAL, sides=5)
            piece.cylinder(x, -1.65, .66, .19, .071, "9d6441", sides=6)
        if not medium:
            # Coffee gear sits on the counter and is visible through the left opening.
            piece.box((-1.53, -1.17, 1.20), (.66, .34, .32), "6a6360")
            face(piece, -1.53, -1.347, 1.26, .56, .10, "ab9a86")
            for x in (-1.63, -1.41, -.74):
                piece.cylinder(x, -1.36, 1.05, .055, .089, "d8bc90", sides=5)
    elif kind == "bakery":
        bakery_display(piece, medium)
        if not medium:
            cabinet(piece, -.96, -.56, 1.40, 1.76, medium)
    else:
        books = kind == "bookshop"
        cabinet(piece, 0, -.43, width * .73, 2.09, medium, books=books, contents=goods)
        cabinet(piece, width * .32, -1.4, width * .24, 1.95, medium, cooler=kind == "konbini", books=books,
                contents=goods)
        if books:
            bookshop_front(piece, width, front, medium)
        elif kind == "konbini":
            for x in (-width * .44, -width * .364):
                piece.box((x, -2.66, .59), (.35, .42, .86), "7e8993")
                face(piece, x, -2.878, .84, .23, .10, color)
        else:
            cabinet(piece, width * .40, -2.59, width * .14, 1.26, medium, contents=goods)


def modern_and_cafe_details(piece, kind, width, medium, letter):
    if kind == "konbini":
        # Two inverted-U guards follow the kerb in the reference, inside the plot.
        for x in (-2.48, 2.48):
            edge = [(-.28, .16), (-.28, .78), (-.21, .91), (.21, .91), (.28, .78), (.28, .16),
                    (.20, .16), (.20, .76), (.16, .83), (-.16, .83), (-.20, .76), (-.20, .16)]
            piece.extrude([(x + a, z) for a, z in edge], -3.08, -3.16, "707c87")
        for x in (-width * .44, -width * .364):
            face(piece, x, -2.881, .851, .136, .041, "252f38")
    elif kind == "pharmacy":
        # 薬 panel: its rim and blue face are one flush grid closing an open box; the glyph fills the face.
        xs, zs = (-2.805, -2.77, -2.27, -2.235), (1.31, 1.35, 1.93, 1.97)
        open_slab(piece, xs[0], xs[-1], zs[0], zs[-1], -2.865, .25, "526069")
        cladding(piece, xs, zs, -2.865, lambda i, j: "25548a" if i == j == 1 else "526069")
        letter("薬", -2.52, -2.881, 1.64, .44, .48, "f4e8c5", 1)
        for x, r in ((-2.96, .15), (-2.18, .12)):
            piece.cylinder(x, -2.70, .17, r * .82, .24, "9d866d", top=r, sides=5)
            piece.cylinder(x, -2.70, .38, r * 1.09, .28, "596649", top=r * .53, sides=5)
        if not medium:
            piece.box((-1.55, -1.03, .59), (.68, .43, .77), "bcaf99")
            face(piece, -1.55, -1.255, .71, .55, .22, "7088a1")
    elif kind == "kissaten":
        # Solid leaning chalkboard, its open base leaves its foot on the plinth.
        profile = [(.015, .17), (.11, .17), (.03, 1.00), (-.065, 1.00)]
        piece.extrude([(y - 2.81, z) for y, z in profile], .13, .67, "79553c", axis="x")
        def board_y(z):
            return -2.817 - .08 * (z - .17) / .83

        piece.add([(.18, board_y(.51), .51), (.62, board_y(.51), .51),
                   (.62, board_y(.93), .93), (.18, board_y(.93), .93)],
                  [(0, 1, 2, 3)], "2e3432")
        for row in range(2 if medium else 4):
            z = .66 + row * .043
            face(piece, .40, board_y(z) - .004, z, .25 + .04 * (row % 2), .014, "caba97")
        for x in (-2.72, 2.72):
            piece.cylinder(x, -2.67, .168, .17, .24, "867563", top=.21, sides=5)
            piece.cylinder(x, -2.67, .39, .24, .27, "556143", top=.15, sides=5)


def facade_panel(piece, left, right, start, end, wall, kind, medium, grid=None):
    if right <= left or end <= start:
        return
    if grid:
        clad_panel(piece, grid, left, right, start, end, wall, CLAD[kind][0])
        return
    piece.box(((left + right) / 2, FACADE + .09, (start + end) / 2), (right - left, .18, end - start), wall)
    surface_grid(piece, left, right, start, end, kind, medium)


def upper_facade(piece, kind, width, h, wall, medium):
    if kind == "kissaten":
        arched_windows(piece, width, ARCH_SILL, wall, medium)  # its brick is laid by kissaten_front
        return
    if kind == "greengrocer":
        x0, x1, low, high = grocer_upper(piece, width, h, wall, medium)
        opening(piece, 0, FACADE - .08, low, x1 - x0, high, medium, tint=BRIGHT["window"], timber=True)
        return
    left, right = -width / 2, width / 2
    rows = (3.57, 5.84) if kind == "konbini" else (4.39,) if kind == "pharmacy" else (3.53,)
    sill = 2.59
    grid = None
    if kind in CLAD:
        _, gap, (px, pz), _ = CLAD[kind]
        scale = 3 if medium else 1
        center = -.15 if kind == "konbini" else 0
        grid = (grid_lines(left, right, px * scale, gap, (center - width * .345, center + width * .345)),
                grid_lines(sill, h, pz * scale, gap, (*rows, *(min(h, z + 1.31) for z in rows))))
    for z in rows:
        arch = kind == "kissaten"
        bottom, top = (z - .47, z + 1.71) if arch else (z, z + 1.31)
        center = -.15 if kind == "konbini" else 0
        holes = [(x - .84, x + .84) for x in (-width * .23, width * .23)] if arch else [
            (center - width * .345, center + width * .345)]
        facade_panel(piece, left, right, sill, bottom, wall, kind, medium, grid)
        edge = left
        for a, b in holes:
            facade_panel(piece, edge, a, bottom, min(h, top), wall, kind, medium, grid)
            edge = b
        facade_panel(piece, edge, right, bottom, min(h, top), wall, kind, medium, grid)
        sill = min(top, h)
        if arch:
            arched_windows(piece, width, bottom, wall, medium)
        else:
            tint = "f2c792" if kind in {"konbini", "pharmacy"} else WARM
            opening(piece, center, FACADE - .13, z, width * .69, z + 1.31, medium, tint=tint,
                    timber=kind == "greengrocer", furnished=kind in {"konbini", "pharmacy"})
        if kind == "greengrocer":
            piece.box((0, -2.64, z - .09), (width * .74, .54, .16), wall)
            guard(piece, 0, -2.88, z, width * .74, medium)
    facade_panel(piece, left, right, sill, h, wall, kind, medium, grid)


def build_detail(piece, kind, medium, letter):
    width, h, wall, color, text = MODELS[kind]
    pitched = kind in {"kissaten", "greengrocer"}
    concrete = kind in {"bookshop", "bakery"}
    top = h + .30 if kind == "bookshop" else h  # the bookshop's side and rear walls rise into parapets
    recessed = kind in {"konbini", "pharmacy", "kissaten"}
    stair_reach = 1.27 if kind == "bakery" else 0
    plinth_extension = .32 if kind == "konbini" else 0
    piece.box((stair_reach / 2, -.02 - plinth_extension / 2, .084),
              (width + .32 + stair_reach, 5.67 + plinth_extension, .168), FLOOR)
    for side in (-1, 1):
        if not (kind == "bakery" and side == -1):  # bakery_upper builds the wall round the corner
            side_wall(piece, side, width, top, wall, recessed, medium, kind, clad=kind in CAFE_GROCER)
        if kind in CLAD:
            # Clad shops: the pier stops under the front slab and as deep as it, so no face lies on the cladding.
            piece.box((side * (width / 2 - .215), FACADE + .09, 1.375), (.43, .18, 2.43), wall)
        elif kind != "kissaten":  # the kissaten's tiled piers are part of kissaten_front
            piece.box((side * (width / 2 - .215), FACADE + .10, 1.43), (.43, .2, 2.54), wall)
    piece.box((0, 2.49, (top + .17) / 2), (width - .43, .18, top - .17), wall)
    if kind in CLAD:
        piece.box((0, .19, 2.69), (width - .43, 4.74, .19), "8f8070")
    elif kind == "kissaten":  # starts behind the facade slab, off the tiled wall plane
        piece.box((0, .20, 2.69), (width - .43, 4.72, .19), "8f8070")
    else:
        piece.box((0, .10, 2.69), (width - .43, 4.92, .19), "8f8070")
    if kind == "bookshop":
        bookshop_upper(piece, width, h, medium, letter, opening)
    elif kind == "bakery":
        bakery_upper(piece, width, h, wall, medium, letter)
    else:
        upper_facade(piece, kind, width, h, wall, medium)
        roof(piece, width, h, pitched, medium)
    if not medium and pitched:
        piece.box((0, -2.58, h - .025), (width + .30, .10, .10), METAL)
    if kind == "pharmacy":
        guard(piece, 0, -2.25, h + .21, width - .2, medium)
    utilities(piece, width, h, wall, kind, medium, recessed)
    frontage(piece, kind, width, color, medium)
    modern_and_cafe_details(piece, kind, width, medium, letter)
    sign_z = 3.00
    if kind == "greengrocer":
        traditional_awning(piece, width + .15, color, medium, letter)
        grocer_front(piece, width, h, letter, medium)
    elif kind == "kissaten":
        inset, side_width = KISSATEN_SIDE
        openings = [(-inset - side_width / 2, -inset + side_width / 2), (-width * .245, width * .245),
                    (inset - side_width / 2, inset + side_width / 2)]
        kissaten_front(piece, width, h, wall, color, openings, letter, medium)
    elif not concrete:  # konbini and pharmacy (CLAD); bookshop_upper and bakery_upper hang their own awnings
        if kind == "pharmacy":
            pharmacy_awning(piece, width + .15, color)
        lightbox(piece, kind, width, color, text, letter)
    if kind == "bakery":
        stair(piece, width / 2, medium, h)
        bakery_landings(piece, width / 2, h, medium)
        landing_lanterns(piece, width / 2, medium)
    if kind in CLAD:
        ac_unit(piece, at=(width * (.14 if kind == "konbini" else .18), .95, h + .085), pipe=0, body="5d6670")
        downpipe(piece, -width / 2 + .1, FACADE, .17, h - .1, medium=medium)
    if kind == "pharmacy":
        # Two window lamps between the upper window and the roof, at 60% of the window's half width.
        for side in (-1, 1):
            gooseneck(piece, side * width * .69 / 2 * .6, FACADE, 5.95, medium=medium)
    if kind == "bakery":
        for x in ((0,) if medium and kind == "bakery" else (-width * .27, width * .27)):
            y, z = (-2.81, 2.59) if kind in {"greengrocer", "bakery"} else (-2.58, sign_z + .41)
            piece.beam((x, FACADE, z + .12), (x, y, z), .064, METAL)
            piece.box((x, y, z), (.19, .16, .10), METAL)
            piece.box((x, y, z - .055), (.14, .12, .037), WARM, 1)
