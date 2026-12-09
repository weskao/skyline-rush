"""Six metre-scale Tokyo storefronts. Blender front −Y becomes glTF front +Z."""

from math import cos, pi, sin
from random import Random


FRAME = "272a2c"
WOOD = "513629"
METAL = "353e46"
ROOF = "293b50"
WARM = "e9a95e"
FLOOR = "62594f"
FACADE = -2.36

# Width, roof spring height, wall and fascia palette. Keep all details inside
# the existing placement box, including the bakery escape stair.
MODELS = {
    "konbini": (6.2, 7.58, "3d4f61", "1b57aa", "コンビニ"),
    "pharmacy": (6.55, 5.81, "a2aab5", "214e91", "薬局"),
    "kissaten": (6.10, 5.25, "744237", "392b24", "珈琲"),
    "greengrocer": (7.40, 5.38, "524034", "346258", "八百屋"),
    "bookshop": (5.90, 5.05, "756e64", "75443a", "古本"),
    "bakery": (5.35, 7.36, "727681", "79423b", "パン"),
}


def face(piece, x, y, z, width, height, color, light=0):
    v = [(x - width / 2, y, z - height / 2), (x + width / 2, y, z - height / 2),
         (x + width / 2, y, z + height / 2), (x - width / 2, y, z + height / 2)]
    piece.add(v, [(0, 1, 2, 3)], color, light)


def cabinet(piece, x, y, width, height, medium, *, cooler=False, books=False):
    frame = METAL if cooler else WOOD
    contents = ("8ba59e", "a15441", "6e8453", "caac78", "84696a", "dfc18e")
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
            piece.box((x, y, z), (width, .42, .07), frame)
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


def opening(piece, x, y, low, width, high, medium, *, tint=None, timber=False, door=False):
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
        face(piece, x, y + .24, (low + high) / 2, width, height, tint, 1)
        piece.box((x, y - .055, low - .03), (width + .24, .34, .095), frame)
        for col in (-1, 0, 1):
            face(piece, x + col * width / 4, y - .116, (low + high) / 2, .045, height, frame)
        if not medium:
            face(piece, x - width * .247, y + .08, high - .09, width * .475, .052, "f3dcaa", 1)
            for row in range(8 if not timber else 2):
                face(piece, x + width * .21, y + .1, high - (row + 1) * height * .09,
                     width * .49, .032, "624c3e")
            face(piece, x - width * .28, y + .15, low + height * .22, width * .19, height * .34, "865e40")
    if door:
        piece.box((x, y, low + height * .29), (.052, .29, .25), "a28459")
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
        opening(piece, x, FACADE - .05, bottom, 2 * radius, spring, medium, tint=WARM, timber=True)
        angles = [i * pi / segments for i in range(segments + 1)]
        for i, (a, b) in enumerate(zip(angles, angles[1:])):
            outer_z = spring + radius + .22
            points = [(x + radius * cos(a), FACADE, outer_z),
                      (x + radius * cos(b), FACADE, outer_z),
                      (x + radius * cos(b), FACADE, spring + radius * sin(b)),
                      (x + radius * cos(a), FACADE, spring + radius * sin(a))]
            piece.add(points, [(0, 1, 2, 3)], wall)
            for r1, r2, shade, y, light in (
                (0, radius, "b88758", FACADE + .11, 1),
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
        section = [(-2.58, h), (2.70, h), (2.70, h + .08), (.06, h + .78), (-2.58, h + .08)]
        piece.extrude(section, left, right, ROOF, axis="x")
        piece.box((0, .06, h + .81), (right - left, .19, .145), "384b60")
        if not medium:
            for side in (-1, 1):
                for row in range(4):
                    dy = (row + .5) * .64
                    y, z = .06 + side * dy, h + .81 - dy * .266
                    piece.box((0, y, z), (right - left, .142, .078), "40536b")
                for i in range(int(width / .27)):
                    x = left + .25 + i * .27
                    piece.beam((x, .06, h + .81), (x, .06 + side * 2.57, h + .124), .105, ROOF, caps=False)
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


def utilities(piece, width, h, wall, kind, medium):
    x = width / 2 - .15
    piece.cylinder(x, FACADE - .14, .18, .070, h - .06, METAL, sides=6)
    piece.box((-x, 2.48, 1.12), (1.07, .16, 1.92), FRAME)
    piece.box((-x + .36, 2.62, 2.22), (.30, .17, .14), WARM, 1)
    piece.box((x - .44, 2.55, 1.05), (.67, .14, .66), METAL)
    if medium:
        return
    piece.beam((x, FACADE - .14, h - .1), (x, FACADE + .1, h + .06), .12, METAL)
    for z in (1.2, 2.6, 4.1, h - .35):
        piece.cylinder(x, FACADE - .14, z, .094, .08, "69737b", sides=6)
    ax, az = x - .56, 3.65
    piece.box((ax, FACADE - .12, az), (.73, .39, .54), "85898c")
    piece.box((ax, FACADE - .32, az), (.53, .023, .37), FRAME)
    for i in range(6):
        face(piece, ax, FACADE - .338, az - .15 + i * .058, .50, .018, "8d9495")
    for dx in (-.24, .24):
        piece.beam((ax + dx, FACADE - .32, az - .27), (ax + dx, FACADE, az - .49), .062, METAL)
    for side in (-1, 1):
        sx = side * (width / 2 + .002)
        seam = "727e8e" if kind == "pharmacy" else "413b3b"
        rows = 14 if kind == "pharmacy" else 4
        for row in range(rows):
            z = .44 + (row + 1) * (h - .77) / rows
            for a, b in ((-2.36, -.12), (.97, 2.52)) if 3.87 < z < 4.57 else ((-2.36, 2.52),):
                piece.add([(sx, a, z), (sx, b, z), (sx, b, z + .015), (sx, a, z + .015)],
                          [(0, 1, 2, 3) if side == 1 else (3, 2, 1, 0)], seam)
        piece.add([(sx, -.11, 3.87), (sx, .96, 3.87), (sx, .96, 4.57), (sx, -.11, 4.57)],
                  [(0, 1, 2, 3) if side == 1 else (3, 2, 1, 0)], wall)
        xa = sx + side * .009
        piece.add([(xa, -.04, 3.94), (xa, .89, 3.94), (xa, .89, 4.5), (xa, -.04, 4.5)],
                  [(0, 1, 2, 3) if side == 1 else (3, 2, 1, 0)], "916a45", 1)


def awning(piece, width, color, kind, medium):
    profile = [(-3.28, 2.62), (-2.36, 3.09), (-2.36, 3.17), (-3.28, 2.72)]
    piece.extrude(profile, -width / 2, width / 2, color, axis="x")
    for x in (-width / 2 + .11, width / 2 - .11):
        piece.beam((x, -3.25, 2.61), (x, FACADE, 2.47), .065, METAL)
    n = 6 if medium else 16 if kind == "bookshop" else 10
    for i in range(n):
        x = -width / 2 + (i + .5) * width / n
        if kind == "greengrocer":
            v = [(x + width / n * j, -3.288, z) for j, z in
                 [(-.5, 2.7), (-.5, 2.58), (-.29, 2.53), (0, 2.51), (.29, 2.53), (.5, 2.58), (.5, 2.7)]]
            piece.add(v, [tuple(range(7))], color)
        elif not medium:
            rib = [(-3.276, 2.718), (-2.358, 3.168), (-2.358, 3.193), (-3.276, 2.743)]
            piece.extrude(rib, x - .019, x + .019, "60717b" if kind == "bookshop" and i % 3 == 1 else color, axis="x", caps=False)


def guard(piece, x, y, z, width, medium):
    piece.box((x, y, z + .66), (width, .06, .065), METAL)
    for i in range(5 if medium else 13):
        count = 4 if medium else 12
        dx = (i / count - .5) * width
        if medium:
            face(piece, x + dx, y, z + .32, .042, .67, METAL)
        else:
            piece.box((x + dx, y, z + .32), (.035, .042, .67), METAL, caps=False)


def stair(piece, edge, medium):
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
        piece.beam((outer, y0, z0 + .68), (outer, y1, end + .68), .058, METAL)
        posts = 3 if medium else 5
        for i in range(posts):
            t = i / (posts - 1)
            y, z = y0 + t * (y1 - y0), z0 + t * 2.85
            piece.box((outer, y, z + .34), (.043, .043, .70), METAL, caps=False)
        far_end = landing + (.28 if y1 > 0 else -.28)
        piece.box(((edge + outer) / 2, far_end, end + .66), (outer - edge, .06, .065), METAL)
        if not medium:
            piece.box(((edge + outer) / 2, far_end, end + .34), (.043, .043, .68), METAL, caps=False)
        piece.box((outer, landing, end / 2), (.093, .093, end), METAL)
        piece.box((edge - .022, landing, end + .93), (.09, .51, 1.82), FRAME)
        face(piece, edge + .055, landing - .13, end + 1.93, .19, .17, WARM, 1)


def produce(piece, x, width, medium):
    for side in (-1, 1):
        piece.box((x + side * (width / 2 - .05), -2.63, .42), (.10, .71, .52), WOOD)
    for z in (.28, .52):
        piece.box((x, -2.97, z), (width, .074, .13), "866045")
    piece.box((x, -2.66, .53), (width, .63, .13), "664e3c")
    rng = Random(41 if x < 0 else 59)
    for _ in range(5 if medium else 16):
        u, v = rng.uniform(-.43, .43), rng.uniform(-.22, .23)
        r = rng.uniform(.06, .105)
        color = ("aa4c2b", "8b9a41", "d69b3a", "b6aa62")[min(3, int((u + .43) * 4.5))]
        piece.cylinder(x + width * u, -2.66 + v, .60, r, r * 1.3, color, top=.66 * r, sides=4)


def frontage(piece, kind, width, color, medium):
    timber = kind in {"kissaten", "greengrocer", "bookshop", "bakery"}
    front, trim = FACADE - .08, WOOD if timber else FRAME
    inset = width * .38
    for x in (-inset, inset):
        opening(piece, x, front, .18, width * .22, 2.48, medium, timber=timber)
        if timber and kind != "greengrocer":
            face(piece, x, front - .054, .42, width * .22, .46, WOOD)
    opening(piece, 0, front + (.18 if kind == "kissaten" else 0), .18, width * .49, 2.48,
            medium, timber=timber, door=kind != "greengrocer")
    piece.box((0, front, 2.14), (width - .47, .16, .071), trim)
    for x in (-width * .29, 0, width * .29):
        piece.box((x, -1.74, 2.565), (.70, .38, .043), "fff0cb" if not timber else WARM, 1)
        if not medium:
            piece.box((x, -.83, 2.565), (.60, .25, .043), WARM, 1)
    face(piece, 0, -.12, 1.39, width - .39, 2.42, "a6754a" if timber else "c09b76", 1)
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
    elif kind == "bakery":
        piece.box((.80, -1.88, .51), (2.28, .58, .66), WOOD)
        for row in range(3):
            z = .82 + row * .39
            piece.box((.80, -1.89, z), (2.28, .59, .064), "9f6745")
            for i in range(3 if medium else 6):
                x = -.14 + i * (.91 if medium else .34)
                color = ("cf8237", "e4a65b", "b86c31")[i % 3]
                if medium:
                    face(piece, x, -1.98, z + .08, .23, .09, color, 1)
                else:
                    piece.cylinder(x, -1.98, z + .031, .115, .12, color, top=.075, sides=5, light=1)
        cabinet(piece, -.96, -.56, 1.40, 1.76, medium)
    else:
        books = kind == "bookshop"
        cabinet(piece, 0, -.43, width * .73, 2.09, medium, books=books)
        cabinet(piece, width * .32, -1.4, width * .24, 1.95, medium, cooler=kind == "konbini", books=books)
        if books:
            cabinet(piece, width * .33, -2.68, width * .22, 1.03, medium, books=True)
            x = -width * .258
            piece.box((x, front - .1, 1.31), (width * .394, .10, 2.27), "475059")
            for i in range(8 if medium else 21):
                z = .24 + i * (.275 if medium else .105)
                face(piece, x, front - .155, z, width * .381, .027, "2e3741")
            if not medium:
                rng = Random(73)
                for i in range(30):
                    z = 2.15 + i * .099
                    x = -width / 2 + .22 + rng.uniform(-.11, .13)
                    y = FACADE - .019 - i % 3 * .003
                    leaf = [(x - .08, y, z), (x, y, z - .045), (x + .08, y, z + .09), (x, y, z + .061)]
                    piece.add(leaf, [(0, 1, 2, 3)], rng.choice(("475741", "586342", "5b653c")))
        elif kind == "konbini":
            for x in (-width * .44, -width * .364):
                piece.box((x, -2.66, .59), (.35, .42, .86), "7e8993")
                face(piece, x, -2.878, .84, .23, .10, color)
        else:
            cabinet(piece, width * .40, -2.59, width * .14, 1.26, medium)


def facade_panel(piece, left, right, start, end, wall, kind, medium):
    if right <= left or end <= start:
        return
    piece.box(((left + right) / 2, FACADE + .09, (start + end) / 2), (right - left, .18, end - start), wall)
    surface_grid(piece, left, right, start, end, kind, medium)


def upper_facade(piece, kind, width, h, wall, medium):
    left, right = -width / 2, width / 2
    rows = (3.57, 5.84) if kind in {"konbini", "bakery"} else (3.53,)
    sill = 2.59
    for z in rows:
        arch = kind == "kissaten"
        bottom, top = (z - .47, z + 1.71) if arch else (z, z + 1.31)
        center = -.15 if kind == "konbini" else 0
        holes = [(x - .84, x + .84) for x in (-width * .23, width * .23)] if arch else [
            (center - width * .345, center + width * .345)]
        facade_panel(piece, left, right, sill, bottom, wall, kind, medium)
        edge = left
        for a, b in holes:
            facade_panel(piece, edge, a, bottom, min(h, top), wall, kind, medium)
            edge = b
        facade_panel(piece, edge, right, bottom, min(h, top), wall, kind, medium)
        sill = min(top, h)
        if arch:
            arched_windows(piece, width, bottom, wall, medium)
        else:
            tint = "d3a06d" if kind in {"konbini", "pharmacy"} else WARM
            opening(piece, center, FACADE - .13, z, width * .69, z + 1.31,
                    medium, tint=tint, timber=kind == "greengrocer")
        if kind in {"greengrocer", "bakery"}:
            piece.box((0, -2.64, z - .09), (width * .74, .54, .16), wall)
            guard(piece, 0, -2.88, z, width * .74, medium)
    facade_panel(piece, left, right, sill, h, wall, kind, medium)


def build_detail(piece, kind, medium, letter):
    width, h, wall, color, text = MODELS[kind]
    pitched = kind in {"kissaten", "greengrocer", "bookshop"}
    stair_reach = 1.27 if kind == "bakery" else 0
    piece.box((stair_reach / 2, -.02, .084), (width + .32 + stair_reach, 5.67, .168), FLOOR)
    for side in (-1, 1):
        piece.box((side * (width / 2 - .11), .10, (h + .17) / 2), (.22, 4.92, h - .17), wall)
        piece.box((side * (width / 2 - .215), FACADE + .10, 1.43), (.43, .2, 2.54), wall)
    piece.box((0, 2.49, (h + .17) / 2), (width - .43, .18, h - .17), wall)
    piece.box((0, .10, 2.69), (width - .43, 4.92, .19), "8f8070")
    upper_facade(piece, kind, width, h, wall, medium)
    roof(piece, width, h, pitched, medium)
    if not medium and pitched:
        piece.box((0, -2.58, h - .025), (width + .30, .10, .10), METAL)
    if kind in {"bakery", "pharmacy"}:
        guard(piece, 0, -2.25, h + .21, width - .2, medium)
    utilities(piece, width, h, wall, kind, medium)
    frontage(piece, kind, width, color, medium)
    modern = kind in {"konbini", "pharmacy"}
    sign_width = width * (.93 if modern else .74)
    sign_y, sign_z = (-2.53, 3.00) if kind in {"konbini", "kissaten"} else (-2.63, 3.27)
    if kind in {"bakery", "greengrocer"}:
        sign_y, sign_z = -3.30, 2.70
        sign_width *= .82
    if kind not in {"konbini", "kissaten"}:
        awning(piece, width + .15, color, kind, medium)
    board = "edf0eb" if modern else color
    piece.box((0, sign_y, sign_z), (sign_width + .10, .15, .60), METAL)
    face(piece, 0, sign_y - .08, sign_z, sign_width, .53, board, int(modern))
    ink = color if modern else "e4c499"
    letter(text, .23 if kind == "pharmacy" else 0, sign_y - .086, sign_z, sign_width * .67, .39, ink, int(not modern))
    if kind == "konbini":
        for z in (sign_z - .208, sign_z + .208):
            face(piece, 0, sign_y - .085, z, sign_width, .078, color)
    if kind == "pharmacy":
        for w, h2 in ((.33, .11), (.11, .33)):
            face(piece, -sign_width * .37, sign_y - .085 - w / 1000, sign_z, w, h2, color)
    if kind == "bakery":
        stair(piece, width / 2, medium)
    if kind in {"pharmacy", "kissaten", "greengrocer", "bakery"}:
        for x in ((0,) if medium and kind == "bakery" else (-width * .27, width * .27)):
            y, z = (-2.81, 2.59) if kind in {"greengrocer", "bakery"} else (-2.58, sign_z + .41)
            piece.beam((x, FACADE, z + .12), (x, y, z), .064, METAL)
            piece.box((x, y, z), (.19, .16, .10), METAL)
            piece.box((x, y, z - .055), (.14, .12, .037), WARM, 1)
