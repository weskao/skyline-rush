"""The second-hand bookshop (古本) above its shopfront: a stained formwork-concrete box with a flat roof behind a
parapet, a small tiled eave, a rusty corrugated awning, ivy up the left side, corner downpipes and a condenser.

Frame: metres, Blender Z up, street front -Y. shopfronts.build_detail builds the ground floor and calls these.
"""

from shopfront_concrete import FACADE, awning, facade, is_seam, seams
from shopfront_fixtures import downpipe, hanging_bulb, open_slab
from species import ac_unit

CONCRETE, PATCH, SEAM, STREAK, EAVE_STAIN = "756e64", "6d665d", "4c4741", "5d5750", "514b45"
RUST, RUST_DARK, STEEL = "8e4a37", "7b3f31", "5d6670"
TILES, TILE_EDGE = ("3c4858", "323c4a"), "283039"
DECK, COPING = "57595a", "605b55"
LETTERS = "f2e3c4"
WINDOW = (-2.0, .9, 3.45, 4.55)  # x0, x1, z0, z1 of the upper window
SKIN_BOTTOM = 2.785  # top of the ground floor's ceiling slab
PARAPET = .30  # side and rear parapets above the roof deck


def bookshop_upper(piece, width, h, medium, letter, window):
    left, right = -width / 2 + .22, width / 2 - .22  # the side walls' front faces close the corners
    top = h + .24
    x0, x1, z0, z1 = WINDOW
    zs = seams(SKIN_BOTTOM, top, .6, [z0, z1, z0 - .7, top - .45], medium)

    def colour(a, b, c, d):
        if is_seam(a, b) or is_seam(c, d):
            return SEAM
        u, z = (a + b) / 2, (c + d) / 2
        if z > top - .45:
            return EAVE_STAIN
        if x0 < u < x1 and z0 - .7 < z < z0:
            return STREAK
        return PATCH if (round(u / .9) + round(z / .6)) % 3 == 0 else CONCRETE

    facade(piece, left, right, zs, [WINDOW], colour, medium)
    window(piece, (x0 + x1) / 2, FACADE - .11, z0, x1 - x0, z1, medium, tint="f4b86e", furnished=True)
    # Front parapet behind the skin, the deck, and copings on the side and rear parapets.
    open_slab(piece, left, right, h - .17, top, FACADE, .2, CONCRETE)
    piece.box((0, (FACADE + .2 + 2.40) / 2, h - .085), (right - left, 2.40 - FACADE - .2, .17), DECK)
    for side in (-1, 1):
        piece.box((side * (width / 2 - .11), .10, h + PARAPET + .03), (.26, 4.96, .06), COPING)
    piece.box((0, 2.49, h + PARAPET + .03), (width - .48, .22, .06), COPING)
    # Small tiled eave along the front top edge, its courses as strips of the sloped skin.
    count = 8 if medium else 26
    awning(piece, -width / 2 - .06, width / 2 + .06, h + .16, h + .44, TILES * (count // 2),
           front=FACADE - .42, back=FACADE + .22, lip=TILE_EDGE, brackets=False)
    for side in (-1, 1):
        downpipe(piece, side * width / 2, FACADE, .17, h + .2, medium=medium)
    ac_unit(piece, at=(-1.55, 2.38, h), pipe=0)
    ivy(piece, -width / 2 + .42, medium)
    # The corrugated awning: rust strips with the odd bare-steel sheet, 古本 painted across it.
    strips = (RUST, RUST_DARK, RUST, STEEL) * (3 if medium else 8)
    awning(piece, -2.85, 2.85, 2.40, 3.42, strips, lip="5a3329", letter=letter, text="古本", ink=LETTERS)
    hanging_bulb(piece, 0, -2.1, 2.59, drop=.55, medium=medium)


def ivy(piece, x, medium):
    """Leaf quads climbing from the awning to the roof, 5 to 11 cm off the wall."""
    for row in range(0, 10, 2 if medium else 1):
        z = 3.40 + row * .19
        for column in ((-.12, .12) if medium else (-.16, 0, .16)):
            u = x + column + .05 * ((row + 1) % 3 - 1)
            y = -2.47 - .03 * ((row + int(column * 10)) % 3)
            piece.add([(u - .11, y + .015, z), (u, y - .018, z - .10),
                       (u + .12, y, z + .015), (u + .022, y + .03, z + .12)],
                      [(0, 1, 2, 3)], ("647659", "4f6145", "5a6b4c")[(row + int(column * 10)) % 3])
