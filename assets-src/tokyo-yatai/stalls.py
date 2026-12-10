"""Near and far cart models on their original pavement pivots and fixture mounts.

Blender metres, front -Y.
"""

from cart import DARK, EDGE, IRON, STEEL, WOOD, chassis, frame, roof, two_sided_strap
from kit_pieces import panel
from ramen_counter import draw_ramen_counter
from ramen_frame import draw_ramen_frame, draw_ramen_stools
from species import noren_curtain, paper_lantern, potted_plant, ramen_noren

# The shared delivery palette has five entries (including the tower material).
GLAZING = 5
RED = "a8352a"


def _ramen_lanterns(piece, width):
    for side in (-1, 1):
        paper_lantern(piece, at=(side * (width / 2 + .12), 0, 0), radius=.18, height=.5, glyphs=False)


def _stools(piece, width, depth, count, height):
    for i in range(count):
        x = (i - (count - 1) / 2) * width / (count + .4)
        y = -depth / 2 - .3427
        piece.cylinder(x, y, height - .047, .17, .047, EDGE, sides=6)
        for sx, sy in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            two_sided_strap(piece, (x + sx * .116, y + sy * .116, 0),
                            (x + sx * .082, y + sy * .082, height - .045), .043, WOOD)


def _cabinet(piece, width, depth, bottom, top):
    """Framed lower boxes with panel doors, a rear sill and dark revealed join lines."""
    piece.box((0, 0, (bottom + top) / 2), (width, depth, top - bottom), DARK)
    for sx in (-1, 1):
        panel(piece, sx * width * .25, -depth / 2 - .01, (bottom + top) / 2,
              width / 2 - .022, top - bottom - .055, -1, EDGE)
        panel(piece, sx * width * .25, depth / 2 + .01, (bottom + top) / 2,
              width / 2 - .022, top - bottom - .055, 1, WOOD)
        panel(piece, sx * .096, depth / 2 + .014, top - .08, .075, .022, 1, IRON)


def ramen_stall(piece, *, width=2.7, depth=1.5, stools=4, height=2.3):
    bed = .53
    draw_ramen_frame(piece, width, depth, height, bed)
    draw_ramen_counter(piece, width, depth, bed)
    draw_ramen_stools(piece, width, depth, stools)
    for side in (-1, 1):
        piece.beam((side * (width / 2 - .06), -.66, height - .10),
                   (side * (width / 2 + .12), -.87, height - .10), .044, IRON, caps=False)
    piece.mount("noren", (0, -depth / 2 - .02, height - .28), ramen_noren, width=width - .80, fixed_pivot=True)
    piece.mount("lantern", (0, -depth / 2 - .12, height - .1), _ramen_lanterns, width=width)


def _oden_display(piece, width):
    # Open wells. The cook-facing side also lets steam rise above the pan.
    front, back = -.53, .15
    half, bottom, top = width / 2 - .26, .615, 1.47
    piece.box((0, -.18, .633), (2 * half, .54, .028), STEEL)
    for x in (-half, -half / 3, 0, half / 3, half):
        # The central seam divides the two removable insert trays.
        piece.box((x, -.18, .699), (.018, .54, .122), "a5aaa5")
    for y in (-.446, -.18, .086):
        piece.box((0, y, .699), (2 * half, .018, .122), STEEL)
    for x, y, tone in ((-.48, -.30, "d7ac66"), (-.47, -.07, "bc8750"), (-.31, -.30, "d6a16a"),
                       (.10, -.31, "dcbf7b"), (.38, -.35, "c98e55"), (.46, -.08, "b8844f")):
        piece.cylinder(x, y, .647, .055, .052, tone, top=.043, sides=4)
    piece.beam((.5, .11, .765), (.76, .23, .76), .016, STEEL, caps=False)
    piece.beam((.5, .15, .765), (.76, .27, .76), .016, STEEL, caps=False)

    for sx in (-1, 1):
        x = sx * (half + .035)
        for y in (front, back):
            piece.box((x, y, (bottom + top) / 2), (.047, .045, top - bottom), WOOD)
        for z in (bottom, top):
            piece.box((x, (front + back) / 2, z), (.046, back - front, .045), EDGE)
        pane = [(x, front, bottom), (x, back, bottom), (x, back, top), (x, front, top)]
        piece.add(pane + pane, [(0, 1, 2, 3), (7, 6, 5, 4)], "c3d1cd", GLAZING)
    for z in (bottom, top):
        piece.box((0, front, z), (2 * half + .11, .054, .05), WOOD)
    piece.box((.32, front, (bottom + top) / 2), (.027, .034, top - bottom), EDGE)
    pane = [(-half - .035, front, bottom), (half + .035, front, bottom),
            (half + .035, front, top), (-half - .035, front, top)]
    piece.add(pane + pane, [(0, 1, 2, 3), (7, 6, 5, 4)], "c3d1cd", GLAZING)


def oden_stand(piece, *, width=1.9, depth=1.15, stools=3, height=2.1):
    bed = .43
    chassis(piece, width / 2 - .044, depth / 2 - .087, axle_x=.18, radius=.36, axle_end=.49, deck=bed)
    frame(piece, width, depth, height, bed)
    roof(piece, (width + .18) / 2, (depth + .18) / 2, height, .22, canvas=False)
    _cabinet(piece, width - .18, depth - .22, bed, .574)
    piece.box((0, -.17, .584), (width + .05, .79, .06), EDGE)
    piece.box((0, .14, .622), (width - .15, .31, .027), STEEL)
    _oden_display(piece, width)
    _stools(piece, width, depth - .04, stools, .44)
    piece.beam((-width / 2 + .05, -.48, height - .1),
               (-width / 2 - .1, -.655, height - .1), .052, WOOD, caps=False)
    piece.mount("noren", (0, -depth / 2 - .02, height - .26), noren_curtain,
                width=width - .3, drop=.6, leaves=3)
    piece.mount("lantern", (-width / 2 - .1, -depth / 2 - .08, height - .1), paper_lantern,
                radius=.2, height=.52, round_=True, inscription="おでん")
    potted_plant(piece, at=(width / 2 + .3, -depth / 2 - .1, 0), pot=.18, pot_height=.3, crown=.38, compact=True)


def _far(piece, width, depth, height, *, roof, valance, wall, pitched=False):
    """Simplified far node: footprint block, counter slab, canopy slab and a lit valance. No stools, pots or lanterns."""
    piece.box((0, 0, .26), (width - .2, depth - .2, .52), wall)
    piece.box((0, -depth / 2 + .3, .55), (width, .6, .08), "7a5636")
    if pitched:
        # The far ramen cart only needs the inward and outward faces of its rear panel.
        for sy in (-1, 1):
            panel(piece, 0, depth / 2 - .05 + .04 * sy, height / 2, width - .1, height, sy, "3c2d20")
    else:
        piece.box((0, depth / 2 - .05, height / 2), (width - .1, .08, height), "3c2d20")
    for sx in (-1, 1):
        piece.box((sx * (width / 2 - .05), -depth / 2 + .05, height / 2), (.1, .1, height), "7a5636",
                  caps=not pitched)
    if pitched:
        x, y = (width + .22) / 2, (depth + .22) / 2
        piece.extrude([(-y, height), (0, height + .35), (y, height), (y, height - .035),
                       (0, height + .315), (-y, height - .035)], -x, x, roof, axis="x")
    else:
        piece.tier(height - .1, (width + .2, depth + .2), .32, .03, roof, top_size=(width * .55, depth * .5))
    if pitched:
        # At distance the valance looks the same from either face of the fabric.
        for sy in (-1, 1):
            panel(piece, 0, -(depth + .2) / 2 - .009 + .009 * sy, height - .2, width + .2, .3, sy, valance, 2)
    else:
        piece.box((0, -(depth + .2) / 2 - .01, height - .2), (width + .2, .04, .3), valance, 2)


BUILDERS = {
    "yatai_ramen": ramen_stall,
    "yatai_oden": oden_stand,
    "yatai_ramen_far": lambda p: _far(p, 2.7, 1.5, 2.3, roof="cfb48b", valance=RED, wall="3c2d20", pitched=True),
    "yatai_oden_far": lambda p: _far(p, 1.9, 1.15, 2.1, roof="2f3440", valance="2b4a6e", wall="3c2d20"),
}
