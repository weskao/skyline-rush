"""Ramen worktop and open storage, in Blender metres with the street side at -Y."""

from math import cos, pi, sin

from cart import DARK, EDGE, IRON, WOOD
from kit_geometry import srgb
from kit_pieces import panel


BRUSHED_STEEL = 7
STEEL = "b8aba0"
AMBER = 2


def _profile(piece, x, y, profile, *, sides=6):
    """Round vessel with separate metal, ceramic or food-coloured bands."""
    vertices = [
        (x + radius * cos(2 * pi * i / sides), y + radius * sin(2 * pi * i / sides), z)
        for radius, z, _, _ in profile for i in range(sides)
    ]
    for j, (_, _, tone, material) in enumerate(profile[:-1]):
        a, b = j * sides, (j + 1) * sides
        piece.add(vertices, [(a + i, a + (i + 1) % sides, b + (i + 1) % sides, b + i)
                             for i in range(sides)], tone, material)
    _, _, tone, material = profile[-1]
    piece.add(vertices, [tuple(range(len(vertices) - sides, len(vertices)))], tone, material)


def _shelf(piece, x, y, z, width, depth, color, *, rear=False):
    x0, x1 = x - width / 2, x + width / 2
    y0, y1 = y - depth / 2, y + depth / 2
    points = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z),
              (x0, y0, z - .029), (x1, y0, z - .029),
              (x1, y1, z - .029), (x0, y1, z - .029)]
    lip = (6, 7, 3, 2) if rear else (4, 5, 1, 0)
    piece.add(points, [(0, 1, 2, 3), lip], color)


def _pot(piece, x, y, z, radius, top):
    _profile(piece, x, y, (
        (radius * .89, z, STEEL, BRUSHED_STEEL),
        (radius, top - .018, "d5bba0", BRUSHED_STEEL),
        (radius * .71, top, STEEL, BRUSHED_STEEL),
    ))
    for side in (-1, 1):
        piece.strap((x + side * radius * .92, y, top - .051),
                    (x + side * radius * 1.19, y, top - .038), .022, (0, 1, 0), IRON)
    panel(piece, x, y, top + .008, .052, .021, -1, IRON)


def _cabinet(piece, width, bed):
    half = width / 2 - .15
    bottom, top = bed - .04, .793
    panel(piece, 0, -.556, (bottom + .732) / 2, 2 * half, .732 - bottom, -1, STEEL, BRUSHED_STEEL)
    panel(piece, 0, -.535, (bottom + top) / 2, 2 * half, top - bottom, 1, DARK)
    _shelf(piece, 0, .058, bottom, 2 * half, 1.03, DARK, rear=True)
    panel(piece, 0, .574, top - .018, 2 * half, .036, 1, EDGE)
    _shelf(piece, .68, .28, .608, .95, .53, EDGE, rear=True)
    for side in (-1, 1):
        # Both leaves sit ajar within the side posts and the original footprint.
        a = side * half
        b = side * (half + .13)
        quad = [(a, .56, bottom), (b, .825, bottom), (b, .825, top), (a, .56, top)]
        inside = [(x - side * .018, y, z) for x, y, z in quad]
        outward = (0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)
        piece.add(quad, [outward], WOOD)
        piece.add(inside, [outward[::-1]], DARK)
        trim = [(x + side * .003, y, top - offset)
                for x, y in ((a, .56), (b, .825)) for offset in (.014, .047)]
        face = (1, 3, 2, 0)
        piece.add(trim, [face if side < 0 else face[::-1]], EDGE)
    for x, y, radius, height in ((-.95, .425, .124, .263), (-.65, .45, .093, .233)):
        _profile(piece, x, y, (
            (radius * .86, bottom, STEEL, BRUSHED_STEEL),
            (radius, bottom + height, "b7a092", BRUSHED_STEEL),
        ), sides=5)
    for x, color in ((.54, "b3a58a"), (.87, "858b81")):
        panel(piece, x, .537, .67, .23, .12, 1, color)
        panel(piece, x, .539, .728, .24, .023, 1, "d0c3ac")


def draw_ramen_counter(piece, width, depth, bed):
    back = depth / 2 - .114
    _cabinet(piece, width, bed)

    # The recessed deck preserves the original serving clearance and burner centers.
    piece.box((0, -.47, .76), (width + .12, .65, .061), STEEL, BRUSHED_STEEL)
    half = (width - .31) / 2
    points = [(-half, -.145, .576), (half, -.145, .576), (half, back, .576), (-half, back, .576)]
    piece.add(points, [(0, 1, 2, 3)], STEEL, BRUSHED_STEEL)
    piece.box((-.24, .25, .608), (1.16, .43, .077), "7d7063", BRUSHED_STEEL)
    for x, radius, top in ((-.50, .172, 1.02), (.05, .123, .94)):
        _shelf(piece, x, .25, .667, 2.26 * radius, 2.17 * radius, IRON)
        _pot(piece, x, .25, .667, radius, top)
        panel(piece, x, .033, .609, .041, .032, -1, IRON)

    # Bake the under-shelf light into the backsplash so it survives on every lighting tier.
    for x0, x1, tones in ((-1.23, -.75, ("6c5b4d", "8b7761", "bf9771", "7c6856")),
                          (-.75, .53, ("8b7761", "68594e", "c4a380", "bf9771")),
                          (.53, 1.23, ("68594e", "68594e", "ae916f", "c4a380"))):
        points = [(x0, back, .576), (x1, back, .576), (x1, back, 1.413), (x0, back, 1.413)]
        piece.add(points, [(0, 1, 2, 3)], STEEL, BRUSHED_STEEL)
        piece.surfaces[-1] = (BRUSHED_STEEL, tuple((*srgb(tone), 1) for tone in tones))
    panel(piece, 0, back + .014, 1.276, width - .23, .966, 1, DARK)
    _shelf(piece, -.14, back - .065, 1.442, 1.32, .265, EDGE)
    panel(piece, -.14, back - .198, 1.414, 1.12, .015, -1, "ffe0a0", AMBER)

    for i, (x, color) in enumerate(((-.54, "a6452e"), (-.29, "a6452e"), (-.04, "caba9c"), (.21, "d6c5a6"))):
        # shortcut: one flared silhouette per bowl stack, add separate rims for hand-held inspection.
        _profile(piece, x, back - .12, (
            (.067, 1.442, color, 0),
            (.107, 1.543 + .011 * (i % 2), "78493c" if i < 2 else "ac987b", 0),
        ), sides=5)

    panel(piece, -.965, back - .09, 1.387, .41, .027, -1, EDGE)
    for i, x in enumerate((-1.17, -1.055, -.927, -.792)):
        end = 1.006 if i < 2 else 1.088
        panel(piece, x, back - .113, (1.379 + end) / 2, .014, 1.379 - end, -1, "bd9162")
        if i < 2:
            points = [(x - .033, back - .118, end), (x + .033, back - .118, end),
                      (x + .018, back - .135, end - .032), (x - .018, back - .135, end - .032)]
            piece.add(points, [(3, 2, 1, 0)], STEEL, BRUSHED_STEEL)
        else:
            _profile(piece, x, back - .125, (
                (.036, end - .106, "836d52", BRUSHED_STEEL),
                (.052, end, "776350", 0),
            ), sides=4)

    for z in (.594, .929, 1.203):
        _shelf(piece, .955, back - .102, z + .014, .53, .25, EDGE)
    for x, color in ((.706, DARK), (1.204, WOOD)):
        panel(piece, x, back - .232, 1.019, .041, .88, -1, color)
    piece.box((.963, back - .143, .733), (.325, .193, .246), "b9b9a4")
    panel(piece, .956, back - .24, .652, .04, .028, -1, "3f6898")
    panel(piece, .95, back - .142, .869, .118, .032, -1, "4b6174")
    for x, color in ((.816, "966737"), (.952, "af8d68"), (1.088, "a6753c")):
        panel(piece, x, back - .155, 1.307, .093, .156, -1, color)
        panel(piece, x, back - .159, 1.397, .072, .024, -1, "c6ad83")
    for x in (.875, 1.06):
        panel(piece, x, back - .20, 1.021, .158, .144, -1, "9d8264")
        panel(piece, x, back - .202, 1.095, .172, .028, -1, "ccae8c")
    _profile(piece, .585, .38, (
        (.043, .576, STEEL, BRUSHED_STEEL),
        (.047, .698, "696056", BRUSHED_STEEL),
    ), sides=4)
    for bottom, top, z in ((.561, .542, .79), (.583, .58, .826), (.606, .625, .806)):
        points = [(bottom, .367, .681), (bottom + .012, .367, .681),
                  (top + .012, .367, z), (top, .367, z)]
        piece.add(points, [(0, 1, 2, 3)], "e2ae69")
