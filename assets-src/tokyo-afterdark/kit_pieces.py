"""Original Tokyo Afterdark architecture. +Y follows the road; street-facing fronts face -Y."""

import random
from math import exp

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
    for offset in range(7):
        near = -(36 + .7 * offset)
        piece.box((0, near, .4 + offset * .31), (26, 1.4, .8), STONE)
        if not far and offset % 2 == 0:
            piece.box((0, near - .7, .52 + offset * .31), (23, .08, .12), WARM, 2)
    # Heights below are real metres above the plaza (asset-brief.md "Tower"); the 333 m tower
    # fills the 163 kit metres between the plaza top and the tip, so the piece's bounds hold.
    scale = 163 / 333
    orange, white = "ea6946", "e3d5c0"
    normals = [(0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0)]

    def up(h):
        return 4 + h * scale

    def half(h):
        # 88 m between leg centres at the ground, closing on the concave curve of the photographs.
        return 44 * exp(-h / 98.5) * scale

    def leg_box(h):
        return (20 - h * .15) * scale

    def at(face, along, h, inset=0):
        r, z = half(h) - inset, up(h)
        return [(along, -r, z), (r, along, z), (-along, r, z), (-r, -along, z)][face]

    def steel(h):
        return (white, 0) if 93 <= h < 120 or 160 <= h < 199 else (orange, 4)

    # Four lattice legs stand apart below 40 m, joined by the arched portals.
    for h0, h1 in ([(0, 40)] if far else [(0, 20), (20, 40)]):
        r0, r1 = half(h0), half(h1)
        i0, i1 = r0 - leg_box(h0), r1 - leg_box(h1)
        for face in range(4):
            piece.beam(at(face, -r0, h0), at(face, -r1, h1), 1.5, orange, 4, caps=False)
            for end in (-1, 1):
                piece.beam(at(face, end * i0, h0), at(face, end * i1, h1), .95, orange, 4, caps=False)
                piece.strap(at(face, end * r0, h0), at(face, end * i1, h1), .5, normals[face], orange, 4)
                piece.strap(at(face, end * r1, h1), at(face, end * i1, h1), .6, normals[face], orange, 4)
                if not far:
                    piece.strap(at(face, end * i0, h0), at(face, end * r1, h1), .5, normals[face], orange, 4)
    arch = [(-1, 6), (-.6, 30), (0, 38), (.6, 30), (1, 6)] if far else \
        [(-1, 6), (-.84, 21), (-.5, 33), (0, 38), (.5, 33), (.84, 21), (1, 6)]
    for face in range(4):
        for (a, ha), (b, hb) in zip(arch, arch[1:]):
            piece.beam(at(face, a * (half(ha) - leg_box(ha)), ha), at(face, b * (half(hb) - leg_box(hb)), hb),
                       1.05, orange, 4, caps=False)
    spans = ([40, 93, 120], [131, 160, 199, 223.5], [232, 252.65]) if far else \
        ([40, 58, 76, 93, 108, 120], [131, 146, 160, 174, 187, 199, 211, 223.5], [232, 242, 252.65])
    for heights in spans:
        for h0, h1 in zip(heights, heights[1:]):
            color, wash = steel(h0)
            r0, r1, width = half(h0), half(h1), 1.9 - h0 * .0044
            for face in range(4):
                piece.beam(at(face, -r0, h0), at(face, -r1, h1), width, color, wash, caps=False)
                piece.strap(at(face, -r0, h0), at(face, r0, h0), width * .62, normals[face], color, wash)
                piece.strap(at(face, -r0, h0), at(face, r1, h1), width * .4, normals[face], color, wash)
                piece.strap(at(face, r0, h0), at(face, -r1, h1), width * .4, normals[face], color, wash)
    # FootTown fills the ground between the legs; the lift shaft climbs from it to the Main Deck.
    piece.box((0, 0, 8.9), (23, 23, 9.8), "8f9499")
    piece.box((0, 0, 38.2), (4.6, 4.6, 49), "5a6370", caps=False)
    for side in (-1, 1):
        for along_y in (False, True):
            for z in ((9,) if far else (6.2, 9, 11.8)):
                panel(piece, 0, side * 11.56, z, 19.5, .8, side, WARM, 2, along_y=along_y)
    if not far:
        piece.box((2, -1, 14.5), (9, 7, 1.4), METAL)
        for x in (-1, 1):
            for y in (-1, 1):
                piece.box((x * 16.6, y * 16.6, 4.6), (11.2, 11.2, 1.2), STONE)
                # Aviation lamps mark the Main Deck roof corners and the legs below it.
                piece.box((x * 8.6, y * 8.6, up(131) + .9), (.9, .9, .7), RED, 3)
                piece.box((x * (half(76) + .9), y * (half(76) + .9), up(76)), (1, 1, .8), RED, 3)
    # Main Deck (two floors) and Top Deck: white bodies with lit glazing, as on the real decks.
    for low, high, width, floors, bays in ((120, 131, 17.6, 2, 5), (223.5, 232, 7.2, 1, 3)):
        base, tall = up(low), up(high) - up(low)
        piece.tier(base - 1, (width - 3, width - 3), 1, 1.2, orange, top_size=(width, width), light=4)
        piece.tier(base, (width, width), tall, 1.2, "ece7da")
        piece.tier(base + tall, (width + .5, width + .5), .45, 1.2, METAL)
        glazed = width - 3
        for side in (-1, 1):
            for along_y in (False, True):
                for floor in range(floors):
                    z = base + tall * (floor + .55) / floors
                    for bay in ([0] if far else range(bays)):
                        centre = 0 if far else (bay - (bays - 1) / 2) * glazed / bays
                        panel(piece, centre, side * (width / 2 + .05), z, glazed if far else glazed / bays - .35,
                              tall / floors * .5, side, WARM, 2, along_y=along_y)
    # White ring platforms in the crown, then the drum and the banded antenna mast.
    for h, radius in (((242, 2.7),) if far else ((237, 2.9), (246, 2.6))):
        piece.cylinder(0, 0, up(h), radius, .7, white)
    piece.cylinder(0, 0, up(252.65), 3.1, 5.4, white, top=2.9)
    for i, radius in enumerate((1.25, 1.05, .85, .65, .45)):
        piece.cylinder(0, 0, 133.07 + i * 6.586, radius, 6.586, white if i % 2 else orange,
                       top=radius - .15, sides=6)
    piece.cylinder(0, 0, 166, .28, 1, RED, light=3)


def panel(piece, x, y, z, width, height, side, color, light=0, *, along_y=False):
    w, h = width / 2, height / 2
    corners = [(x - w, y, z - h), (x + w, y, z - h), (x + w, y, z + h), (x - w, y, z + h)]
    if along_y:
        corners = [(y, x, z) for x, y, z in corners]
        side = -side
    piece.add(corners, [(0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)], color, light)


def commercial_front(piece, shape, medium):
    width, depth, floors = (25.6, 16.1, 4) if shape == "podium" else (23.2, 16.8, 5)
    eave = 4.6
    height = eave + (floors - 1) * 3.2
    concrete = "999892" if shape == "podium" else "a19b8e"
    if medium:
        rooftop = height + .38
        piece.box((0, 0, rooftop / 2), (width, depth, rooftop), concrete)
        piece.box((width / 4, .65, rooftop + .55), (4.9, 4.3, 1.1), concrete)
    else:
        piece.tier(0, (width + .5, depth + .5), .26, .65, "7a807c")
        piece.tier(.26, (width, depth), height - .26, .56, concrete)
        piece.tier(height, (width + .4, depth + .18), .38, .56, METAL)
        piece.tier(height + .38, (4.9, 4.3), 1.1, .2, concrete, at=(width / 4, .65))
    # A wrapped metal cornice joins the concrete floors to the lower shop arcade.
    piece.box((0, 0, 5.55), (30.4, depth + 2.2, .24), "48504f")
    bays = (-.37, -.185, 0, .185, .37)
    for side in (-1, 1):
        frontage = side * (depth / 2 + .025)
        if not medium:
            piece.box((0, frontage, eave - .02), (width + .03, 1.6, .23), "343e49")
        for index, fraction in enumerate(bays):
            x = width * fraction
            lit = index in (0, 2, 3)
            if index == 1 and (not medium or side < 0):
                # Three indigo noren leaves hang forward of the recessed shop glazing.
                for leaf in (-1, 0, 1):
                    panel(piece, x + leaf * .98, frontage + side * .52, 3.55,
                          .92, .78 - abs(leaf) * .1, side, "324e64")
            if not medium:
                panel(piece, x, frontage, 2.26, width * .165, 3.45, side, "403b3a")
                panel(piece, x, frontage + side * .07, 1.04, width * .14, .11, side, "3c3834")
            panel(piece, x, frontage + side * .04, 2.34,
                  width * .137, 3.02, side, "ffe1a2" if lit else "78858a", 2 if lit else 0)
            if not medium or side < 0:
                panel(piece, x, frontage + side * .88, 4.11, width * .144, .41, side,
                      "575044" if index % 2 else "c3a880")
            if not medium:
                for mullion in (-1, 0, 1):
                    panel(piece, x + mullion * width * .036, frontage + side * .10, 2.53,
                          .095, 2.64, side, "3a3530")
        if not medium:
            # Individual shop fascias replace the full-façade billboard.
            for x, color, lamp in ((-.37, "b9ad90", 0), (-.185, "3c5158", 0),
                                   (0, "d1ad74", 2), (.185, "b45441", 0), (.37, "437a88", 0)):
                panel(piece, width * x, frontage + side * .87, 4.10, width * .115, .29, side, color, lamp)
            for x in (-.46, .46):
                piece.box((x * width, frontage + side * .25, 6.65), (.69, .47, 2.54), "66615b")
                panel(piece, x * width, frontage + side * .504, 6.65, .48, 1.82, side, "efc587", 2)
        for floor in range(floors - 1):
            base = eave + floor * 3.2
            if not medium:
                piece.box((0, frontage, base + .25), (width + .13, .9, .22), "a4a7a3")
            panel(piece, 0, frontage + side * (.4 if not medium else .04),
                  base + .68, width - .48, .64, side, "686e6a" if floor == 1 else "6d7880")
            for index, fraction in enumerate(bays):
                warm = (index + floor * 2) % 5 in (1, 3)
                x = width * fraction
                if not medium:
                    panel(piece, x, frontage, base + 1.76, width * .132, 1.7, side, "4a5053")
                panel(piece, x, frontage + side * .025, base + 1.76, width * .112, 1.43, side,
                      "e5c18b" if warm else "697a83", 2 if warm else 0)
                if not medium:
                    panel(piece, x, frontage + side * .053, base + 1.76, .075, 1.44, side, "494a46")


def facade_medium(piece, shape, width, depth, height):
    for side in (-1, 1):
        for level in range(3, int(height / 3.6), 4):
            z = level * 3.6 + .4
            upper = shape == "tall" and z >= 4.75 + height * .63
            half_width = (width - (7 if upper else 2)) / 2
            y = side * (depth - (3 if upper else 2 if shape == "tall" else 1)) / 2 + side * .04
            for index, fraction in enumerate((-.69, -.24, .20, .66)):
                tint = 2 if (level // 4 + index) % 5 == 0 else 1
                panel(piece, fraction * half_width + (2 if upper else 0), y + (1 if upper else 0),
                      z, half_width * .18, .8, side, "add7e1", tint)


def facade(piece, shape, medium=False):
    if shape in ("podium", "corner"):
        commercial_front(piece, shape, medium)
        return
    width, depth, height = {"mid": (28, 25, 55), "tall": (34, 26, 92)}[shape]
    rng = random.Random(284 + int(height))
    piece.tier(0, (width + 1.2, depth + 1.4), .45, 1.4, STONE)
    piece.tier(.45, (width, depth), 4.3, 2.2, DARK)
    if shape == "tall":
        piece.tier(4.75, (width - 2, depth - 2), height * .63, 1.2, GLASS)
        piece.tier(4.75 + height * .63, (width - 7, depth - 3), height * .25, 1.1, GLASS, at=(2, 1))
        piece.tier(4.75 + height * .88, (width * .42, depth - 9), height * .067, 1.1, DARK, at=(4, 2))
    else:
        piece.tier(4.75, (width - .9, depth - 1), height - 7, 2.4, GLASS)
    piece.tier(height - 1.1, (width * (.46 if shape == "tall" else .92), depth - 2), 1.2, 1, DARK)
    for side in ((-1,) if medium else (-1, 1)):
        # Set the ground-floor lobby into the podium under a projecting metal canopy.
        face = side * (depth / 2 + .04)
        panel(piece, 0, face, 2.2, width * .44, 3.2, side, "172331")
        for x in (-.13, -.044, .044, .13):
            panel(piece, x * width, face + side * .035, 2.24, width * .078, 2.72, side, "b49b70")
        piece.box((0, face, 4.03), (width * .49, 1.7, .23), METAL)
    if medium:
        facade_medium(piece, shape, width, depth, height)
        return
    for level in range(2, int(height / 3.6)):
        z = level * 3.6 + .4
        upper = shape == "tall" and z >= 4.75 + height * .63
        crown = shape == "tall" and z >= 4.75 + height * .88
        frontage = ((width * .42 if crown else width - 7 if upper else width - 2) / 2
                    if shape == "tall" else (width - .9) / 2)
        offset_x, offset_y = (4, 2) if crown else (2, 1) if upper else (0, 0)
        half_depth = (depth - (9 if crown else 3 if upper else 2 if shape == "tall" else 1)) / 2
        for sign in (-1, 1):
            face = offset_y + sign * (half_depth + .04)
            for i in range(-4, 5):
                x = offset_x + i * frontage / 4.8
                if rng.random() < .37:
                    continue
                light = 1 if rng.random() > .18 else 2
                panel(piece, x, face + sign * .075, z, frontage / 6.1, .68, sign, "add7e1", light)
            panel(piece, offset_x, face, z - 1, frontage * 2 - 2.6, .18, sign, METAL)
            if shape == "mid" or z < 58:
                flank = sign * (width - (2 if shape == "tall" else .9)) / 2
                for off in (-.28, -.04, .19):
                    tint = 2 if (level + int(off * 10)) % 6 == 0 else 0
                    panel(piece, depth * off, flank + sign * .03, z, depth * .15, .7,
                          sign, "61717d", tint, along_y=True)
    if shape == "tall":
        piece.box((1, 0, height + 1.65), (12, 10, 3), METAL)
        piece.cylinder(1, .1, height + 3, .22, 4.2, METAL)
        piece.box((1, .1, height + 7.35), (.55, .55, .5), RED, 3)


def rail_span(piece, *, high=False):
    # Preserve the 28 m repeat, shoulder setback and tunnel soffit.
    for side in (-1, 1):
        x = side * 15.3
        piece.tier(0, (4.7, 5.3), .8, .55, DARK, at=(x, 0))
        piece.tier(.8, (3.4, 4.1), 5.42, .4, STONE, top_size=(2.9, 3.5), at=(x, 0))
        piece.tier(6.22, (2.9, 3.5), .7, .55, "969b9e", top_size=(4.5, 6.1), at=(x, 0))
        for end in (-1, 1):
            panel(piece, x, end * 2.05, 1.37, 2.8, .75, end, DARK)
            for stripe in (-1, 0, 1):
                a = x + stripe * .86
                y = end * 2.07
                points = [(a - .33, y, 1.05), (a, y, 1.05), (a + .33, y, 1.69), (a, y, 1.69)]
                piece.add(points, [(0, 1, 2, 3) if end < 0 else (3, 2, 1, 0)], YELLOW)
        piece.box((side * 13.9, 0, 6.64), (.8, 27.96, .45), METAL)
        for y in (-7, 7):
            piece.box((side * 10.7, y, 6.59), (.76, 4.9, .42), METAL)
            piece.box((side * 10.7, y, 6.35), (.51, 4.65, .13), WARM, 2)
        for offset in (3, 8):
            x_beam = side * offset
            piece.box((x_beam, 0, 6.73), (.18, 28, .40), DARK)
            piece.box((x_beam, 0, 6.51), (.62, 28, .12), METAL)
        for z, width, depth in ((7.02, .52, .20), (7.89, .52, .21), (8.95, .4, .45)):
            piece.box((side * 17.2, 0, z), (width, 27.96, depth), METAL)
        for y in (-9, 0, 9):
            piece.box((side * 17.2, y, 9.06), (.15, .17, 1.25), METAL)
    piece.tier(6.92, (34.1, 28.02), .96, .38, "697786", top_size=(34.65, 28.02))
    piece.tier(7.88, (34.65, 28.02), .16, .38, "969b9e", top_size=(35.4, 28.02))
    piece.box((0, 0, 8.14), (8.9, 28, .2), DARK)
    for y in (-9.33, 0, 9.33):
        piece.box((0, y, 6.76), (29, .55, .52), METAL)
    for x in (-7, -3.75, -2.26, 2.26, 3.75, 7):
        piece.box((x, 0, 8.36), (.17, 28.01, .18), METAL)
    if high:
        rail_span_detail(piece)


def rail_span_detail(piece):
    """Optional High trim in the rail_span frame, using just Street structure."""
    for side in (-1, 1):
        for y in (-10.5, -3.5, 3.5, 10.5):
            piece.beam((side * 17.20, y - .36, 7.09), (side * 17.44, y + .36, 7.83), .18, "89939b")
        for y in (-7, 7):
            piece.box((side * 10.7, y, 6.59), (.81, 4.2, .39), DARK)
        piece.box((side * 15.3, 0, 6.21), (3.5, 4.55, .25), METAL)


def train(piece, *, high=False):
    silver, jade, window_tint = "bac6c9", "15896e", "747e78"
    piece.tier(0, (3.5, 22.8), .48, .35, DARK)
    piece.tier(.48, (3.82, 23.45), 2.68, .42, silver)
    piece.tier(3.16, (3.82, 23.45), .31, .42, "74838f", top_size=(3.34, 22.7))
    piece.tier(3.47, (2.65, 22.2), .09, .4, METAL, top_size=(2.35, 21.6))
    piece.tier(.91, (3.85, 23.47), .38, .42, jade)
    for side in (-1, 1):
        panel(piece, 0, side * 1.916, 3.04, 22.54, .09, side, jade, along_y=True)
        for y in (-8.1, -2.7, 2.7, 8.1):
            panel(piece, y, side * 1.933, 1.81, 1.72, 2.36, side, METAL, along_y=True)
            for leaf in (y - .4, y + .4):
                panel(piece, leaf, side * 1.944, 1.81, .74, 2.24, side, silver, along_y=True)
                panel(piece, leaf, side * 1.957, 1.10, .74, .38, side, jade, along_y=True)
                panel(piece, leaf, side * 1.965, 2.29, .56, 1.02, side, GLASS, along_y=True)
                panel(piece, leaf, side * 1.979, 2.47, .36, .42, side, WARM, 2, along_y=True)
            panel(piece, y, side * 2.0115, .66, 1.8, .13, side, DARK, along_y=True)
        for y, width in ((-10.15, 1.55), (-5.4, 3.08), (0, 3.08), (5.4, 3.08), (10.15, 1.55)):
            panel(piece, y, side * 1.947, 2.24, width, 1.14, side, DARK, along_y=True)
            panel(piece, y, side * 1.961, 2.23, width - .17, .88, side, window_tint, along_y=True)
            panel(piece, y, side * 1.978, 2.57, width - .29, .23, side, WARM, 2, along_y=True)
            if high and width > 2:
                piece.box((side * 1.967, y, 2.24), (.08, .13, 1.04), METAL)
                piece.box((side * 1.938, y, 1.73), (.14, width, .085), "939fa5")
        if high:
            for y in (-7.2, 7.2):
                piece.box((side * 1.62, y, .37), (.55, 2.25, .41), METAL)
                piece.box((side * 1.29, y, 3.44), (.32, 2.45, .22), DARK)
    for end in (-1, 1):
        y = end * 11.74
        panel(piece, 0, y, 2.34, 2.78, 1.35, end, GLASS)
        panel(piece, 0, end * 11.76, 2.14, .79, 1.93, end, DARK)
        panel(piece, 0, end * 11.78, 2.38, .54, .9, end, window_tint)
        panel(piece, 0, end * 11.78, 2.97, .57, .14, end, WARM, 2)
        for x in (-.92, .92):
            panel(piece, x, end * 11.765, 2.40, .72, .73, end, "536b77")
            panel(piece, x, end * 11.775, 2.64, .69, .12, end, "a7b5b4")
        for x in (-1.34, 1.34):
            piece.box((x, y, .94), (.24, .13, .24), WARM, 2)
            panel(piece, x * .73, end * 11.76, .94, .2, .15, end, RED)
        piece.box((0, end * 11.65, .48), (.8, .33, .28), METAL)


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
    panel(piece, 2.3, -2.32, 50.75, 1.91, 1.52, -1, "aebbb6")
    panel(piece, 2.3, -2.34, 50.75, .12, 1.55, -1, DARK)
    for x in (-12.5, -11.65, -10.8):
        panel(piece, x, -.87, 49.53, .09, 2.18, -1, DARK)
    piece.beam((0, 0, 54), (24, 0, 51.1), .12, DARK)
    piece.beam((0, 0, 54), (-13, 0, 51.1), .12, DARK)
    piece.beam((19, 0, 49), (19, 0, 33), .09, METAL)
    piece.box((19, 0, 32.8), (.55, .55, .71), YELLOW)
    piece.beam((19, 0, 32.52), (19.38, 0, 31.91), .22, DARK)
    piece.beam((19.38, 0, 31.91), (19.72, 0, 32.28), .22, DARK)
    piece.box((0, 0, 54.1), (.64, .64, .39), RED, 3)


def barrier(piece, medium=False):
    piece.tier(0, (1.36, 11.7), .35, .15, STONE, top_size=(.62, 11.7))
    piece.tier(.35, (.62, 11.7), .88, .11, STONE, top_size=(.44, 11.7))
    for side in (-1, 1):
        for y in (-3.9, 0, 3.9):
            x = side * .35
            panel(piece, y, x, .78, 2.42, .62, side, DARK, along_y=True)
            for j in (-.67, .18):
                tip = y + j
                face = x + side * .015
                corners = [(face, tip + a, .78 + b) for a, b in
                           ((-.29, -.26), (.04, -.26), (.29, 0), (.04, .26), (-.29, .26), (-.04, 0))]
                faces = [(0, 1, 2, 5), (5, 2, 3, 4)]
                piece.add(corners, faces if side > 0 else [f[::-1] for f in faces], "f4d1a2" if j < 0 else "bd5446")
    if medium:
        for y in (-4.4, 0, 4.4):
            piece.box((0, y, 1.36), (.22, .20, .22), WARM, 2)
        return
    for y in (-4.4, 0, 4.4):
        piece.box((0, y, 1.4), (.24, .3, .38), METAL)
        piece.box((0, y, 1.61), (.22, .19, .23), WARM, 2)


def service_hall(piece):
    piece.tier(0, (21, 28), .65, .7, STONE)
    piece.tier(.65, (20, 27), 6.4, .7, METAL)
    piece.tier(7.05, (21.2, 28.2), .6, .7, DARK)
    for sign in (-1, 1):
        for x in (-5, 5):
            y = sign * 13.55
            piece.box((x, y, 3), (8, .14, 4.6), DARK)
            for z in (1.3, 1.8, 2.3, 2.8, 3.3, 3.8, 4.3, 4.8):
                panel(piece, x, y + sign * .12, z, 7.65, .095, sign, STONE)
            piece.box((x, y + sign * .4, 5.75), (3.8, .7, .25), WARM, 2)
        flank = sign * 10.03
        for y in (-8.4, -2.8, 2.8, 8.4):
            panel(piece, y, flank, 4.6, 4.3, 1.52, sign, DARK, along_y=True)
            for leaf in (-1, 1):
                panel(piece, y + leaf, flank + sign * .035, 4.62, 1.8, 1.14, sign,
                      "a99b79" if y < 0 else "536773", along_y=True)
    piece.tier(7.65, (15, 6), 3.4, .22, "6b3f3e", at=(-.5, 3.8))
    for i in range(-6, 7):
        piece.box((i, .79, 9.35), (.13, .15, 3.24), METAL)
