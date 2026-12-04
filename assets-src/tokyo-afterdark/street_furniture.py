"""Metre-scale Tokyo roadside pieces using the street kit palette."""

from kit_pieces import panel


def crossing_signal(piece):
    piece.cylinder(0, 0, 0, .19, 6.48, "636a69", top=.13, sides=6)
    piece.box((1.3, 0, 6.25), (2.6, .17, .15), "454c4a")
    piece.tier(5.93, (1.05, .34), .41, .08, "30373a", at=(2.28, 0))
    for i, color in enumerate(("b86e49", "685c41", "49685d")):
        x = 1.99 + i * .285
        # Clipped lenses and a dark upper visor keep the three lights readable at driving speed.
        outline = [(-.09, -.04), (-.04, -.09), (.04, -.09), (.09, -.04),
                   (.09, .04), (.04, .09), (-.04, .09), (-.09, .04)]
        piece.add([(x + a, -.175, 6.13 + b) for a, b in outline],
                  [tuple(range(8))], color, 3 if i == 0 else 0)
        panel(piece, x, -.177, 6.244, .224, .041, -1, "171e21")


def sidewalk_guard(piece):
    for y in (-2.7, 2.7):
        piece.cylinder(0, y, 0, .063, 1, "7f8786", sides=6)
    for z, color in ((.57, "697675"), (.94, "a1aaa6")):
        piece.box((0, 0, z), (.092, 5.47, .069), color)
    for side in (-1, 1):
        for y in (-2.48, 2.48):
            panel(piece, y, .047 * side, .94, .19, .061, side, "d7ac64", along_y=True)


def rail_bed(piece):
    piece.tier(0, (46.9, 7), 7.92, .36, "495560")
    piece.tier(7.92, (47, 7.2), .24, .24, "75818a")
    piece.tier(8.16, (46.7, 6.65), .62, .28, "566571")
    for side in (-1, 1):
        for x in (-17.45, -5.8, 5.8, 17.45):
            # Sloped haunches frame each recessed retaining-wall bay.
            face = [(x - 5.37, .25), (x + 5.37, .25), (x + 5.37, 5.7),
                    (x + 3.96, 7.4), (x - 3.96, 7.4), (x - 5.37, 5.7)]
            order = tuple(range(6))
            piece.add([(a, side * 3.51, b) for a, b in face],
                      [order if side < 0 else order[::-1]], "394650")


def street_tree(piece):
    piece.cylinder(0, 0, 0, .22, 3.35, "5a4b3d", top=.12, sides=6)
    piece.beam((0, 0, 2.1), (1.1, .13, 3.28), .19, "5a4b3d")
    for at, width, foliage in [((-.74, -.28), 2.5, "435d43"),
                              ((.82, .21), 2.4, "354f3e"),
                              ((.05, .17), 3.1, "506847")]:
        z = 3.0 if width < 3 else 3.76
        # Off-centre crowns and a jagged skirt give each planted tree a pruned silhouette.
        cx, cy = at
        rim = [(1, 0), (.70, .66), (.16, 1), (-.58, .81),
               (-1, .13), (-.68, -.69), (-.12, -1), (.77, -.63)]
        vertices = [(cx - .08, cy, z)]
        vertices.extend((cx + a * width / 2, cy + b * width * .425, z + .56 + (i % 3) * .09)
                        for i, (a, b) in enumerate(rim))
        lower = [(0, (i + 1) % 8 + 1, i + 1) for i in range(8)]
        upper = [(i, (i + 1) % 8, 8) for i in range(8)]
        piece.add(vertices, lower, "354d3b")
        piece.add(vertices[1:] + [(cx + .21, cy - .10, z + 1.48)], upper, foliage)


def vending(piece):
    piece.tier(0, (1.36, .93), 2.02, .075, "bcbcb0")
    piece.box((0, -.478, 1.31), (1.16, .065, 1.18), "343c45")
    panel(piece, 0, -.52, 1.83, 1.1, .16, -1, "d16d54")
    for level, row in enumerate(("e6b26e", "81ac9b", "e5cbae")):
        z = 1.56 - level * .25
        for column, color in enumerate((row, "a26c53", "689b99", row, "d5c7a0")):
            panel(piece, -.44 + column * .15, -.515, z, .102, .15, -1, color)
        panel(piece, -.135, -.517, z - .1, .76, .035, -1, "ddd0ac", 2)
    panel(piece, .41, -.517, 1.19, .15, .33, -1, "606a70")
    panel(piece, .41, -.52, 1.24, .09, .07, -1, "a5beab")
    piece.box((-.06, -.488, .43), (.68, .075, .23), "2d353d")


def viaduct(piece):
    for x in (-9, 0, 9):
        piece.cylinder(x, 0, 0, .9, 15.6, "6b7880", sides=6)
        piece.tier(14.6, (1.7, 1.7), 1.4, .25, "889297", top_size=(2.8, 2.8), at=(x, 0))
    piece.tier(14.95, (26, 6.95), 2.05, .28, "536673")
    for y in (-3.42, 3.42):
        piece.box((0, y, 16.65), (25.3, .16, .24), "91a19e")
        side = -1 if y < 0 else 1
        for x in (-8.55, 0, 8.55):
            panel(piece, x, side * 3.485, 15.76, 8.10, .79, side, "334652")
