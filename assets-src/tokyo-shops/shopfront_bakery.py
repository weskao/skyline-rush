"""The corner bakery (パン) above its shopfront: a four-storey grey concrete block whose front-left corner is rounded,
with balconies on the two top floors that follow the curve, a rooftop railing, TV antenna and condenser, and a
lantern at each landing of the exterior stair.

Frame: metres, Blender Z up, street front -Y. shopfronts.build_detail builds the ground floor and calls these.
"""

from math import cos, pi, sin

from shopfront_concrete import FACADE, STEEL, _offset, awning, band, bend, clad, facade, is_seam, placed, \
    plan_slab, rail, sash, seams
from shopfront_fixtures import wall_lantern
from species import ac_unit

GREY, PATCH, SEAM, STREAK, SLAB = "727681", "6a6e78", "4b4e56", "5d6069", "7e828c"
ROOF, BALCONY = "5b5e63", "686c75"
LETTERS = "fbeedd"
FLOORS = (3.10, 4.55, 6.00)  # the three upper storeys
RADIUS = .6
SKIN_BOTTOM = 2.785  # top of the ground floor's ceiling slab
LANDINGS = ((2.41, 4.38), (-1.94, 7.23))  # (y, z) of the lantern at each stair landing


def windows():
    return [(x0, x1, f + .22, f + 1.17) for f in FLOORS for x0, x1 in ((-1.85, -.35), (.75, 1.45))]


def corner(width, medium, radius=RADIUS, rx=None):
    """Plan points of the rounded corner, from the left wall round to the street wall."""
    cx, cy = -width / 2 + RADIUS, FACADE + RADIUS
    steps = 3 if medium else 6
    return [(cx - (rx or radius) * cos(k * pi / 2 / steps), cy - radius * sin(k * pi / 2 / steps))
            for k in range(steps + 1)]


def bakery_upper(piece, width, h, wall, medium, letter):
    left, right = -width / 2, width / 2
    openings = windows()
    fixed = [z for w in openings for z in w[2:]]
    if not medium:  # floor-line bands and the stains under the sills and the roof edge
        fixed += [z for f in FLOORS for z in (f - .08, f + .08, f - .45)] + [h - .35]
    zs = seams(SKIN_BOTTOM, h, 1.45, fixed, medium)  # floor lines carry most joints

    def colour(a, b, c, d):
        if is_seam(a, b) or is_seam(c, d):
            return SEAM
        u, z = (a + b) / 2, (c + d) / 2
        if any(abs(z - f) < .08 for f in FLOORS):
            return SLAB
        if z > h - .35 or any(x0 < u < x1 and z0 - .67 < z < z0 for x0, x1, z0, _ in openings):
            return STREAK
        return PATCH if (round(u / .9) + round(z / .6)) % 3 == 0 else GREY

    path = corner(width, medium)
    # The left wall: full length on the ground floor, behind the curve above it; then the curved skin and the
    # street wall up to the right wall's front face.
    piece.box((left + .11, .10, (.17 + SKIN_BOTTOM) / 2), (.22, 4.92, SKIN_BOTTOM - .17), wall)
    piece.box((left + .11, (path[0][1] + 2.56) / 2, (SKIN_BOTTOM + h) / 2), (.22, 2.56 - path[0][1], h - SKIN_BOTTOM),
              wall)
    place, lengths = bend(path)
    clad(piece, lengths, zs, place, lambda a, b, c, d: colour(-9, -8, c, d))
    facade(piece, path[-1][0], right - .22, zs, openings, colour, medium, pitch=1.8)  # formwork panels
    for w in openings:
        wide = w[0] < 0
        sash(piece, w, 3 if wide else 2, "f6c07a", medium, curtain="e3a565" if wide else None)
    # Balconies on the two top floors wrap the corner from the left wall to mid-front.
    ledge = [(left, path[0][1] + .5)] + path + [(-.1, FACADE)]
    for f in FLOORS[1:]:
        band(piece, ledge, .5, f - .16, f, BALCONY)
        rail(piece, _offset(ledge, .46), f, medium, height=.72, spacing=.3)
    roof_top = h + .17
    outline = [(right + .08, FACADE - .08), (right + .08, 2.64), (left - .08, 2.64)]
    outline += [(x - .08 * cos(k * pi / 2 / (len(path) - 1)), y - .08 * sin(k * pi / 2 / (len(path) - 1)))
                for k, (x, y) in enumerate(path)]
    plan_slab(piece, outline, h, roof_top, ROOF)
    edge = corner(width, medium, radius=.49, rx=.525)
    rail(piece, [(2.55, 2.40), (-2.6, 2.40)] + edge + [(2.55, -2.25), (2.55, 2.40)], roof_top, medium, height=.72,
         spacing=.55)
    if medium:
        piece.box((1.5, 2.15, roof_top + .32), (.78, .3, .63), "d8d2c0")
    else:
        ac_unit(piece, at=(1.5, 2.3, roof_top), pipe=0)
    mast = (-1.25, 1.65)
    piece.cylinder(*mast, roof_top, .028, 8.47 - roof_top, STEEL, sides=4 if medium else 6)
    for z, reach in ((8.16, .48), (8.30, .38), (8.42, .28)):
        piece.beam((mast[0] - reach, mast[1], z), (mast[0] + reach, mast[1], z), .022, STEEL, caps=False)
        if not medium:
            for k in (-1, 0, 1):
                x = mast[0] + k * reach / 1.6
                piece.beam((x, mast[1] - .13, z), (x, mast[1] + .13, z), .012, STEEL, caps=False)
    awning(piece, -(width + .15) / 2, (width + .15) / 2, 2.40, 3.08, ("79423b", "6f3c35") * (2 if medium else 5),
           lip="5c2c27", drop=.16, letter=letter, text="パン", ink=LETTERS)


def landing_lanterns(piece, edge, medium):
    """A wall lantern on the stair side wall beside each landing door, standing out toward +X."""
    for y, z in LANDINGS:
        placed(piece, lambda x, v, w, y=y: (edge - v, y + x, w), lambda z=z: wall_lantern(piece, 0, 0, z, medium=medium))
