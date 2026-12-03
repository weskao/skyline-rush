"""Original Tokyo Afterdark architecture. +Y follows the road; street-facing fronts face -Y."""

import random

STONE = "777e86"
DARK = "242e40"
GLASS = "202f42"
METAL = "434c5b"
RED = "cf452c"
YELLOW = "d29135"
WARM = "ffb664"


def tower(piece, far=False):
    piece.tier(0, (76, 76), 2.8, 5, DARK)
    piece.tier(2.8, (72, 72), 1.2, 5, STONE)
    piece.tier(4, (62, 62), 2.6, 4, METAL)
    for offset in range(7):
        near = -(36 + .7 * offset)
        piece.box((0, near, .4 + offset * .31), (26, 1.4, .8), STONE)
        if not far and offset % 2 == 0:
            piece.box((0, near - .7, .52 + offset * .31), (23, .08, .12), WARM, 2)
    levels = [(6, 32.5), (15, 29.9), (27, 25.6), (40, 21.6), (55, 17.4),
              (72, 13.8), (89, 10.6), (101, 8.9), (119, 6.6), (135, 3.7), (146, 2.3)]
    if far:
        levels = levels[::2]
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for (z, r), (top, narrow) in zip(levels, levels[1:]):
        low = [(x * r, y * r, z) for x, y in corners]
        high = [(x * narrow, y * narrow, top) for x, y in corners]
        for i in range(4):
            j = (i + 1) % 4
            orange = int(z // 22) % 2 == 0 or z < 72
            steel = RED if orange else "ddd1bf"
            piece.beam(low[i], high[i], 2.5 if z < 55 else 1.5, steel)
            piece.beam(low[i], low[j], .95, steel)
            piece.beam(low[i], high[j], .58 if z < 101 else .42, steel)
            if not far:
                piece.beam(low[j], high[i], .58 if z < 101 else .42, steel)
                for u in (.18, .59):
                    point = tuple(a + u * (b - a) for a, b in zip(low[i], high[i]))
                    piece.box(point, (.92, .92, .82), RED, 3)
    for height, width in [(88, 31), (132, 14)]:
        piece.tier(height, (width - 3, width - 3), 1.5, 3, RED, top_size=(width, width))
        piece.tier(height + 1.5, (width, width), 4.8, 3, GLASS)
        piece.tier(height + 6.3, (width + .4, width + .4), .8, 3, METAL)
        for side in (-1, 1):
            for n in range(-3, 4):
                window = n * (width - 6) / 7
                piece.box((window, side * (width / 2 + .01), height + 4), ((width - 6) / 8, .17, 2.5), WARM, 2)
                piece.box((side * (width / 2 + .01), window, height + 4), (.17, (width - 6) / 8, 2.5), WARM, 2)
    piece.cylinder(0, 0, 145, 2.35, 5.5, RED, top=1.8)
    for i in range(5):
        piece.cylinder(0, 0, 150 + i * 3.2, 1.4 - i * .16, 3.2, RED if i % 2 else "e4d1ae",
                       top=1.28 - i * .16)
    piece.cylinder(0, 0, 166, .28, 1, RED, light=3)


def panel(piece, x, y, z, width, height, side, color, light=0):
    w, h = width / 2, height / 2
    corners = [(x - w, y, z - h), (x + w, y, z - h), (x + w, y, z + h), (x - w, y, z + h)]
    piece.add(corners, [(0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)], color, light)


def facade_medium(piece, shape, width, depth, height):
    storefront = shape in ("podium", "corner")
    for side in (-1, 1):
        if storefront:
            face = side * (depth / 2 + .08)
            panel(piece, 0, face, 3.05, 20, 4.3, side, "bdab8d", 2)
            piece.box((0, face + side * 1.2, 5.65), (23.7, 2.75, .43), "453038")
            panel(piece, 0, face + side * 2.62, 5.65, 23, .19, side, "ed53a3", 4)
            panel(piece, 0, face, 12.35, 22, 9.15, side, "17497c")
            for x, rise in ((-6, 2.6), (-2, 4.3), (2, 5.6), (6, 7.2)):
                y = face + side * .025
                points = [(x - 1.3, y, 8.3), (x + 1.3, y, 8.3), (x + 1.3, y, 8.3 + rise)]
                piece.add(points, [(0, 1, 2) if side < 0 else (2, 1, 0)], "53befe", 1)
        for level in range(6 if storefront else 3, int(height / 3.6), 4):
            z = level * 3.6 + .4
            upper = shape == "tall" and z >= 4.75 + height * .63
            half_width = (width - (7 if upper else 2)) / 2
            y = side * (depth - (3 if upper else 2 if shape == "tall" else 1)) / 2 + side * .04
            for index, fraction in enumerate((-.69, -.24, .20, .66)):
                tint = 2 if (level // 4 + index) % 5 == 0 else 1
                panel(piece, fraction * half_width + (2 if upper else 0), y + (1 if upper else 0),
                      z, half_width * .18, .8, side, "add7e1", tint)


def facade(piece, shape, medium=False):
    width, depth, height = {"podium": (28, 19, 22), "corner": (28, 24, 33), "mid": (28, 25, 55), "tall": (34, 26, 92)}[shape]
    rng = random.Random(284 + int(height))
    storefront = shape in ("podium", "corner")
    piece.tier(0, (width + 1.2, depth + 1.4), .45, 1.4, STONE)
    piece.tier(.45, (width, depth), 6.4 if storefront else 4.3, 2.2, DARK)
    if shape == "tall":
        piece.tier(4.75, (width - 2, depth - 2), height * .63, 1.2, GLASS)
        piece.tier(4.75 + height * .63, (width - 7, depth - 3), height * .25, 1.1, GLASS, at=(2, 1))
        piece.tier(4.75 + height * .88, (width * .42, depth - 9), height * .067, 1.1, DARK, at=(4, 2))
    else:
        piece.tier(6.85 if storefront else 4.75, (width - .9, depth - 1), height - 7, 2.4, GLASS)
    piece.tier(height - 1.1, (width * (.46 if shape == "tall" else .92), depth - 2), 1.2, 1, DARK)
    if medium:
        facade_medium(piece, shape, width, depth, height)
        return
    if storefront:
        for sign in (-1, 1):
            face = sign * (depth * .5 + .05)
            for x in (-10.5, -7, -3.5, 0, 3.5, 7, 10.5):
                piece.box((x, face, 2.7), (2.85, .18, 4.55), "beac8b", 2 if abs(x) > 8 else 0)
                piece.box((x - 1.43, face, 3.35), (.16, .43, 5.2), METAL)
                piece.box((x, face, 1.45), (2.93, .4, .2), DARK)
            piece.box((0, face + sign * 1.2, 5.65), (23.7, 2.75, .43), "453038")
            piece.box((0, face + sign * 2.6, 5.7), (23.2, .09, .15), "ed53a3", 4)
            piece.box((0, face, 12.3), (22.6, .45, 9.85), METAL)
            piece.box((0, face + sign * .28, 12.35), (22, .15, 9.15), "17497c")
            for i in range(8):
                x = -9.8 + i * 2.79
                y = face + sign * .371
                top = 8.4 + (i * 1.8) % 8
                p = [(x, y, 8.2), (x + 1.94, y, 8.2), (x + 1.94, y, top + .62)]
                piece.add(p, [(0, 1, 2) if sign == -1 else (2, 1, 0)], "53befe", 1)
                piece.box((x - .43, y, 12.35), (.07, .05, 9.1), DARK)
        piece.tier(17.3, (width, depth), .65, 2.5, STONE)
        piece.tier(17.84, (width + .05, depth + .05), .12, 2.5, "dd4b9e", light=4)
    for level in range(2 if not storefront else 6, int(height / 3.6)):
        z = level * 3.6 + .4
        frontage = (width - 2 if shape != "tall" or z < 63 else width - 8) * .5
        if shape == "tall" and z > 84:
            frontage = width * .2
        for sign in (-1, 1):
            face = sign * (depth * .5 - (.44 if shape != "tall" else 1.1))
            face -= sign * (1.4 if shape == "tall" and z > 63 else 0)
            for i in range(-4, 5):
                x = i * frontage / 4.8
                if rng.random() < .37:
                    continue
                light = 1 if rng.random() > .18 else 2
                piece.box((x, face, z), (frontage / 6.1, .15, .68), "add7e1", light)
            piece.box((0, face, z - 1), (frontage * 2, .38, .17), METAL)
    if shape == "tall":
        piece.box((1, 0, height + 1.65), (12, 10, 3), METAL)
        piece.cylinder(1, .1, height + 3, .22, 4.2, METAL)
        piece.box((1, .1, height + 7.35), (.55, .55, .5), RED, 3)


def rail_span(piece):
    for side in (-1, 1):
        x = side * 15.3
        piece.tier(0, (4.7, 5.3), .8, .55, DARK, at=(x, 0))
        piece.tier(.8, (3.4, 4.1), 5.42, .4, STONE, top_size=(2.9, 3.5), at=(x, 0))
        piece.tier(6.22, (2.9, 3.5), .7, .4, STONE, top_size=(4.5, 6.1), at=(x, 0))
        for y in (-1, 1):
            for stripe in range(-2, 3):
                piece.box((x + stripe * .56, y * 2.06, 1.15), (.22, .05, .86), YELLOW)
        piece.box((side * 13.9, 0, 6.64), (.8, 27.96, .45), METAL)
        piece.box((side * 10.7, 0, 6.35), (.54, 10.6, .13), WARM, 2)
        piece.box((side * 17.2, 0, 8.95), (.4, 27.96, .45), METAL)
        for y in (-9, 0, 9):
            piece.box((side * 17.2, y, 9.06), (.15, .17, 1.25), METAL)
    piece.box((0, 0, 7.48), (35.4, 28.02, 1.12), STONE)
    piece.box((0, 0, 8.14), (8.9, 28, .2), DARK)
    for y in (-9.33, 0, 9.33):
        piece.box((0, y, 6.76), (29, .55, .52), METAL)
    for x in (-7, -3.75, -2.26, 2.26, 3.75, 7):
        piece.box((x, 0, 8.36), (.17, 28.01, .18), METAL)


def train(piece):
    piece.tier(0, (3.5, 22.8), .48, .35, DARK)
    piece.tier(.48, (3.82, 23.45), 2.68, .42, "cbcfc7")
    piece.tier(3.16, (3.82, 23.45), .4, .42, METAL, top_size=(3.2, 22.3))
    piece.tier(.91, (3.85, 23.47), .38, .42, "15896e")
    for side in (-1, 1):
        x = side * 1.924
        for i in range(-4, 5):
            y = i * 2.32
            piece.box((x, y, 2.24), (.07, 1.89, 1.15), DARK)
            piece.box((x + side * .05, y, 2.24), (.055, 1.56, .84), WARM, 2)
            piece.box((x + side * .06, y + .22, 2.24), (.055, .1, .92), METAL)
        for y in (-10.8, 10.8):
            piece.box((x, y, 1.79), (.08, .52, 2.2), METAL)
    for y in (-11.75, 11.75):
        piece.box((0, y, 2.36), (2.16, .1, 1.17), GLASS)
        for x in (-1.34, 1.34):
            piece.box((x, y, .94), (.24, .13, .24), WARM, 2)


def crane(piece):
    piece.tier(0, (8, 8), 1.3, .4, STONE)
    for x in (-1.55, 1.55):
        for y in (-1.55, 1.55):
            piece.beam((x, y, 1.3), (x, y, 53), .45, YELLOW)
    for z in range(2, 50, 4):
        for x in (-1.55, 1.55):
            piece.beam((x, -1.55, z), (x, 1.55, z + 4), .25, YELLOW)
            piece.beam((-1.55, x, z + 4), (1.55, x, z), .25, YELLOW)
    for y in (-.66, .66):
        for z in (49.3, 51.1):
            piece.beam((-14, y, z), (35, y, z), .22, YELLOW)
        for i in range(-12, 34, 4):
            piece.beam((i, y, 49.3), (i + 2, y, 51.1), .16, YELLOW)
            piece.beam((i + 2, y, 51.1), (i + 4, y, 49.3), .16, YELLOW)
    piece.box((-11.65, 0, 49.5), (3.4, 1.7, 2.3), STONE)
    piece.box((2.3, -1.45, 50.65), (2.5, 1.7, 2.3), GLASS)
    piece.beam((0, 0, 54), (24, 0, 51.1), .12, DARK)
    piece.beam((0, 0, 54), (-13, 0, 51.1), .12, DARK)
    piece.beam((19, 0, 49), (19, 0, 33), .09, METAL)
    piece.box((19, 0, 32.8), (.55, .55, .71), YELLOW)
    piece.box((0, 0, 54.1), (.64, .64, .39), RED, 3)


def barrier(piece, medium=False):
    piece.tier(0, (1.36, 11.7), .35, .15, STONE, top_size=(.62, 11.7))
    piece.tier(.35, (.62, 11.7), .88, .11, STONE, top_size=(.44, 11.7))
    if medium:
        for y in (-4.4, 0, 4.4):
            piece.box((0, y, 1.36), (.22, .20, .22), WARM, 2)
        return
    for y in (-4.4, 0, 4.4):
        piece.box((0, y, 1.4), (.24, .3, .38), METAL)
        piece.box((0, y, 1.61), (.22, .19, .23), WARM, 2)
    for side in (-1, 1):
        for y in (-3.9, 0, 3.9):
            x = side * .35
            piece.box((x, y, .78), (.09, 2.42, .62), DARK)
            for j in (-.63, .18):
                piece.beam((x + side * .056, y + j - .15, .49), (x + side * .056, y + j + .15, .78), .16, YELLOW)
                piece.beam((x + side * .056, y + j + .15, .78), (x + side * .056, y + j - .15, 1.04), .16, YELLOW)


def service_hall(piece):
    piece.tier(0, (21, 28), .65, .7, STONE)
    piece.tier(.65, (20, 27), 6.4, .7, METAL)
    piece.tier(7.05, (21.2, 28.2), .6, .7, DARK)
    for sign in (-1, 1):
        for x in (-5, 5):
            y = sign * 13.55
            piece.box((x, y, 3), (8, .14, 4.6), DARK)
            for z in (1.3, 1.8, 2.3, 2.8, 3.3, 3.8, 4.3, 4.8):
                piece.box((x, y + sign * .15, z), (7.65, .14, .11), STONE)
            piece.box((x, y + sign * .4, 5.75), (3.8, .7, .25), WARM, 2)
    piece.tier(7.65, (15, 6), 3.4, .22, "6b3f3e", at=(-.5, 3.8))
    for i in range(-6, 7):
        piece.box((i, .79, 9.35), (.13, .15, 3.24), METAL)
