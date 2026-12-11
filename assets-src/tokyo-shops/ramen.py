"""Two-storey ramen shop from the storefront-kit elevation, facing Blender −Y."""

from kit_pieces import panel

FRAME = "342820"
CEDAR = "61432f"
EDGE = "8b694a"


def ramen_front(piece, medium, lettering):
    def face(x, depth, z, width, height, tone, light=0):
        panel(piece, x, depth, z, width, height, -1, tone, light)

    face(0, -2.67, 2.64, 7.6, .42, FRAME)
    for x, width in ((-2.91, 1.78), (2.86, 1.88)):
        face(x, -2.67, 1.34, width, 2.22, CEDAR)
    face(-3.18, -2.69, 1.93, .32, .46, FRAME)
    face(-3.18, -2.70, 1.93, .24, .36, "ffd293", 1)
    face(2.7, -2.69, 1.54, 1.43, 1.5, FRAME)
    face(2.7, -2.70, 1.54, 1.31, 1.38, "b98554", 1)
    face(2.7, -2.72, 1.46, 1.38, .07, CEDAR)
    for x in ((2.5, 2.9) if medium else (2.18, 2.36, 2.54, 2.72, 2.9, 3.08, 3.26)):
        face(x, -2.73, 1.54, .056, 1.4, FRAME)
    for x in (-2.03, -1.04, .32, 1.91):
        face(x, -2.71, 1.34, .11, 2.22, FRAME)
    face(1.11, -2.69, .51, 1.49, .55, CEDAR)
    face(-1.55, -2.69, .51, .89, .55, CEDAR)
    face(1.11, -2.71, 1.27, 1.48, .058, EDGE)
    face(-1.55, -2.71, 1.27, .88, .058, EDGE)
    face(0, -2.72, .27, 3.91, .08, EDGE)

    # The four fabric leaves sit in front of the entrance and leave sightlines under the hem.
    face(-.08, -3.105, 2.47, 4.04, .063, EDGE)
    for x, char, tone in zip((-1.48, -.55, .38, 1.31), "らーめん", ("ead6b5", "f2dfbe", "e6cfa9", "f1dbb8")):
        points = [(x - .447, -3.11, 1.79), (x + .447, -3.11, 1.79), (x + .431, -3.085, 2.46),
                  (x - .431, -3.085, 2.46), (x, -3.13, 2.13)]
        piece.add(points, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], tone)
        if not medium:
            lettering(char, x, -3.135, 2.13, .58, .43)

    face(0, -2.695, 4.56, 5.25, 1.62, FRAME)
    face(0, -2.707, 4.56, 5.01, 1.39, "bf935e", 1)
    for x in ((-1.66, 0, 1.66) if medium else (-2.04, -1.58, -1.12, -.67, 0, .67, 1.12, 1.58, 2.04)):
        face(x, -2.728, 4.56, .065, 1.42, CEDAR)
    face(0, -2.744, 4.07, 5.19, .1, EDGE)

    # A wood counter, amber shelf and bowls are visible through the clear opening.
    face(0, .68, 1.54, 7.6, 2.61, "88674b")
    face(-.26, .64, 1.73, 4.06, .65, "b08355", 1)
    face(-.26, .63, 1.53, 4.11, .10, CEDAR)
    face(-.26, -1.07, .64, 4.33, .81, CEDAR)
    piece.add([(-2.52, -1.14, 1.07), (2, -1.14, 1.07), (2, -.48, 1.07), (-2.52, -.48, 1.07),
               (-2.52, -1.14, 1.00), (2, -1.14, 1.00)], [(0, 1, 2, 3), (4, 5, 1, 0)], EDGE)
    if medium:
        return
    for x, tone in ((-1.72, "b24e36"), (-1.02, "e4c692"), (.57, "bf5d41"), (1.27, "ead6ad")):
        piece.cylinder(x, .48, 1.63, .13, .16, tone, top=.22, sides=5)
    for x in (-1.44, .65):
        piece.cylinder(x, -.77, 1.12, .21, .13, "899097", sides=6)
