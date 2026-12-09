"""Near cart models, on their original pavement pivots and animated fixture mounts.

Blender metres, front -Y. The same chassis and roof builders serve both carts.
The far nodes retain the original silhouettes and triangle count.
"""

from cart import DARK, EDGE, IRON, STEEL, WOOD, chassis, frame, roof, two_sided_strap
from kit_pieces import panel
from species import menu_board, noren_curtain, paper_lantern, potted_plant

# The shared delivery palette has five entries (including the tower material).
GLAZING = 5
RED = "a8352a"


def _ramen_lanterns(piece, width):
    for side in (-1, 1):
        paper_lantern(piece, at=(side * (width / 2 + .12), 0, 0), radius=.18, height=.5,
                      paper="ffe0af")


def _stools(piece, width, depth, count, height):
    for i in range(count):
        x = (i - (count - 1) / 2) * width / (count + .4)
        y = -depth / 2 - .3427
        piece.cylinder(x, y, height - .047, .17, .047, EDGE, sides=6)
        for sx, sy in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            two_sided_strap(piece, (x + sx * .116, y + sy * .116, 0),
                            (x + sx * .082, y + sy * .082, height - .045), .043, WOOD)


def _cabinet(piece, width, depth, bottom, top, *, y=0, metal_front=False):
    """Framed lower boxes with panel doors, a rear sill and dark revealed join lines."""
    piece.box((0, y, (bottom + top) / 2), (width, depth, top - bottom), DARK)
    for sx in (-1, 1):
        panel(piece, sx * width * .25, y - depth / 2 - .01, (bottom + top) / 2,
              width / 2 - .022, top - bottom - .055, -1, STEEL if metal_front else EDGE)
        panel(piece, sx * width * .25, y + depth / 2 + .01, (bottom + top) / 2,
              width / 2 - .022, top - bottom - .055, 1, WOOD)
        panel(piece, sx * .096, y + depth / 2 + .014, top - .08, .075, .022, 1, IRON)


def _pot(piece, x, y, base, radius, height):
    top = base + height
    piece.cylinder(x, y, base, radius * .93, height, STEEL, top=radius, sides=6)
    piece.cylinder(x, y, top, radius * 1.02, .019, "777d7e", top=radius * .78, sides=6)
    piece.box((x, y, top + .034), (.064, .026, .028), IRON)
    for sx in (-1, 1):
        piece.box((x + sx * radius, y, top - .043), (.066, .077, .024), IRON)


def _ramen_counter(piece, width, depth):
    # The serving lip sits higher than the recessed burner deck. Emitter at (-.5, .25, .87).
    piece.box((0, -.47, .76), (width + .12, .65, .061), STEEL)
    piece.box((-.22, .15, .54), (width - .50, .6, .06), "81898a")
    piece.box((-.24, .25, .608), (1.16, .43, .077), IRON)
    for x, r, h in ((-.5, .187, .211), (.05, .139, .15)):
        _pot(piece, x, .25, .64, r, h)

    # Rear backsplash, its shelf with stacked bowls, and water on the cook's right.
    piece.box((0, depth / 2 - .058, 1.27), (width - .16, .077, .9), WOOD)
    panel(piece, -.38, depth / 2 - .101, 1.13, 1.58, .57, -1, "7e8381")
    for z in (1.24, 1.52):
        piece.box((.65, .53, z), (1.14, .29, .045), EDGE)
    for x, tone in ((.28, "b7543e"), (.63, "dcc29d"), (.93, "e6d4b7")):
        piece.cylinder(x, .51, 1.545, .052, .08, tone, top=.10, sides=6)
    piece.box((.96, .38, .77), (.26, .23, .32), "c3c3aa")
    piece.box((.96, .38, .948), (.08, .08, .036), "57728b")

    for x in (-.90, -.80, -.70):
        panel(piece, x, .48, 1.30, .015, .22, -1, "a9aba0")
        panel(piece, x, .478, 1.16, .064, .066, -1, STEEL)


def ramen_stall(piece, *, width=2.7, depth=1.5, stools=4, height=2.3):
    bed = .53
    chassis(piece, width / 2 - .045, depth / 2 - .115, axle_x=-.35, radius=.355, axle_end=.66, deck=bed)
    frame(piece, width, depth, height, bed)
    roof(piece, (width + .22) / 2, (depth + .22) / 2, height, .35, canvas=True)
    _cabinet(piece, width - .18, depth - 1.06, bed, .74, y=-.27, metal_front=True)
    _ramen_counter(piece, width, depth)
    _stools(piece, width, depth, stools, .46)
    for side in (-1, 1):
        piece.beam((side * (width / 2 - .06), -.66, height - .10),
                   (side * (width / 2 + .12), -.87, height - .10), .044, IRON, caps=False)
    piece.mount("noren", (0, -depth / 2 - .02, height - .28), noren_curtain,
                width=width - .35, drop=.78, leaves=4, color=RED, trim="9a2c25", inscription="ラーメン")
    piece.mount("lantern", (0, -depth / 2 - .12, height - .1), _ramen_lanterns, width=width)
    menu_board(piece, at=(width / 2 + .45, -depth / 2 - .35, 0), width=.45, height=.85)
    potted_plant(piece, at=(-width / 2 - .4, -depth / 2 - .1, 0), pot=.2, pot_height=.32, crown=.42, compact=True)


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
                radius=.2, height=.52, round_=True, paper="f4a259", inscription="おでん")
    potted_plant(piece, at=(width / 2 + .3, -depth / 2 - .1, 0), pot=.18, pot_height=.3, crown=.38, compact=True)


def _far(piece, width, depth, height, *, roof, valance, wall):
    """Simplified far node: footprint block, counter slab, canopy slab and a lit valance. No stools, pots or lanterns."""
    piece.box((0, 0, .26), (width - .2, depth - .2, .52), wall)
    piece.box((0, -depth / 2 + .3, .55), (width, .6, .08), "7a5636")
    piece.box((0, depth / 2 - .05, height / 2), (width - .1, .08, height), "3c2d20")  # back panel closes the view through
    for sx in (-1, 1):
        piece.box((sx * (width / 2 - .05), -depth / 2 + .05, height / 2), (.1, .1, height), "7a5636")
    piece.tier(height - .1, (width + .2, depth + .2), .32, .03, roof, top_size=(width * .55, depth * .5))
    piece.box((0, -(depth + .2) / 2 - .01, height - .2), (width + .2, .04, .3), valance, 2)


BUILDERS = {
    "yatai_ramen": ramen_stall,
    "yatai_oden": oden_stand,
    "yatai_ramen_far": lambda p: _far(p, 2.7, 1.5, 2.3, roof="2f3440", valance=RED, wall="3c2d20"),
    "yatai_oden_far": lambda p: _far(p, 1.9, 1.15, 2.1, roof="2f3440", valance="2b4a6e", wall="3c2d20"),
}
