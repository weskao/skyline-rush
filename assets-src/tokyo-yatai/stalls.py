"""Yatai food stalls, composed from the shared species (species.py): ramen stall, oden stand and their far LODs.

Frame (kit convention): front faces -Y (glTF +Z), origin at the centre of the footprint on the pavement. The customer side
is the front; the cook works behind the counter. Reference: street-details/closeup-yatai.png (wooden frame, canopy,
dark-blue noren, red lanterns, counter, stools, storage cabinet, pots).

Knobs: ramen_stall(width, depth, stools) / oden_stand(width, depth, stools); the far nodes keep each near node's
footprint and height. Variant nodes: yatai_ramen, yatai_oden, yatai_ramen_far, yatai_oden_far.
Used by: build.py; runtime placement src/tokyo-yatai-plan.ts. Each near node is one InstancedMesh per LOD band.
"""

from species import menu_board, noren_curtain, paper_lantern, potted_plant

WOOD, DARK, ROOF, RED, STEEL = "7a5636", "3c2d20", "2f3440", "a8352a", "8b9296"

# Original katakana strokes for ラーメン on the front fascia, in reading order.
RAMEN_STROKES = (
    ((.06, .85, .72, .85), (.0, .58, .84, .58), (.84, .58, .38, .06)),
    ((.1, .54, .86, .54),),
    ((.15, .7, .8, .25), (.78, .89, .63, .49), (.63, .49, .19, .08)),
    ((.08, .82, .37, .64), (.13, .12, .65, .39), (.65, .39, .89, .76)),
)


def _ramen_sign(piece, y, z):
    for index, letter in enumerate(RAMEN_STROKES):
        for a, b, c, d in letter:
            x = (index - 1.8) * .19
            piece.beam((x + a * .16, y, z + b * .16), (x + c * .16, y, z + d * .16), .016, "fff0d4", 2, caps=False)


def _ramen_lanterns(piece, width):
    for sx in (-1, 1):
        paper_lantern(piece, at=(sx * (width / 2 + .12), 0, 0), radius=.18, height=.5)


def _stool(piece, x, y, *, height=.46):
    piece.cylinder(x, y, height - .05, .17, .05, "5b3f28", sides=8)
    for sx, sy in ((-.1, -.1), (.1, -.1), (-.1, .1), (.1, .1)):
        piece.beam((x + sx, y + sy, 0), (x + sx * 1.2, y + sy * 1.2, height - .05), .035, DARK)


def _frame(piece, width, depth, height):
    for sx in (-1, 1):
        for sy in (-1, 1):
            piece.box((sx * (width / 2 - .05), sy * (depth / 2 - .05), height / 2), (.1, .1, height), WOOD)
    for sx in (-1, 1):  # side rails
        piece.box((sx * (width / 2 - .05), 0, height - .08), (.08, depth, .1), DARK)


def _canopy(piece, width, depth, height, *, drop=.3, rise=.35):
    over = .22
    piece.tier(height, (width + over, depth + over), rise, .04, ROOF, top_size=(width * .55, depth * .5))
    piece.box((0, -(depth + over) / 2 - .01, height - drop / 2 + .04), (width + over, .04, drop), RED)  # valance


def ramen_stall(piece, *, width=2.7, depth=1.5, stools=4, height=2.3):
    _frame(piece, width, depth, height)
    # counter: slab on a boxed base, the cook's side behind it
    piece.box((0, -depth / 2 + .32, .52), (width - .1, .62, .08), STEEL)
    piece.box((0, -depth / 2 + .32, .24), (width - .3, .5, .46), DARK)
    piece.box((0, -depth / 2 + .02, .85), (width - .1, .06, .72), "5b3f28")  # front board
    for i in range(stools):
        _stool(piece, (i - (stools - 1) / 2) * (width / (stools + .4)), -depth / 2 - .32)
    # stove with two pots (stock, noodles) and a steel lid
    for i, px in enumerate((-.5, .35)):
        piece.cylinder(px, depth / 2 - .5, .55, .26 - i * .03, .3, STEEL, top=.28 - i * .03, sides=8)
        piece.cylinder(px, depth / 2 - .5, .85, .2, .03, "5d6568", sides=8)
    piece.box((0, depth / 2 - .5, .26), (width - .6, .6, .5), DARK)
    # storage cabinet at the back right and a crate of bowls on the left
    piece.box((width / 2 - .4, depth / 2 - .3, .8), (.55, .45, 1.6), "5a3d2a")
    piece.box((-width / 2 + .38, depth / 2 - .3, .2), (.5, .4, .4), "9c8466")
    _canopy(piece, width, depth, height)
    _ramen_sign(piece, -(depth + .22) / 2 - .036, height - .2)
    piece.mount("noren", (0, -depth / 2 - .02, height - .28), noren_curtain,
                width=width - .35, drop=.78, leaves=4, color=RED)
    piece.mount("lantern", (0, -depth / 2 - .12, height - .1), _ramen_lanterns, width=width)
    menu_board(piece, at=(width / 2 + .45, -depth / 2 - .35, 0), width=.45, height=.85)
    potted_plant(piece, at=(-width / 2 - .4, -depth / 2 - .1, 0), pot=.2, pot_height=.32, crown=.42)


def oden_stand(piece, *, width=1.9, depth=1.15, stools=3, height=2.1):
    _frame(piece, width, depth, height)
    piece.box((0, -depth / 2 + .3, .5), (width - .1, .6, .08), WOOD)
    piece.box((0, -depth / 2 + .3, .24), (width - .25, .48, .44), DARK)
    # divided simmering tray: a steel trough, one lit amber section, a lid
    piece.box((0, -depth / 2 + .3, .6), (width - .5, .46, .14), STEEL)
    piece.box((-.3, -depth / 2 + .3, .68), (.5, .38, .02), "d99a52", 2)
    piece.box((.4, -depth / 2 + .3, .67), (.5, .38, .03), "5d6568")
    for i in range(stools):
        _stool(piece, (i - (stools - 1) / 2) * (width / (stools + .3)), -depth / 2 - .3, height=.44)
    piece.box((width / 2 - .3, depth / 2 - .22, .55), (.42, .36, 1.1), "5a3d2a")
    piece.tier(height, (width + .18, depth + .18), .22, .03, ROOF, top_size=(width * .7, depth * .6))
    piece.box((0, -(depth + .18) / 2 - .01, height - .1), (width + .18, .04, .26), "2b4a6e")  # blue valance
    piece.mount("noren", (0, -depth / 2 - .02, height - .26), noren_curtain,
                width=width - .3, drop=.6, leaves=3, color="6e2a2a")
    piece.mount("lantern", (-width / 2 - .1, -depth / 2 - .08, height - .1), paper_lantern,
                radius=.2, height=.52, round_=True)
    potted_plant(piece, at=(width / 2 + .3, -depth / 2 - .1, 0), pot=.18, pot_height=.3, crown=.38)


def _far(piece, width, depth, height, *, roof, valance, wall):
    """Simplified far node: footprint block, counter slab, canopy slab and a lit valance. No stools, pots or lanterns."""
    piece.box((0, 0, .26), (width - .2, depth - .2, .52), wall)
    piece.box((0, -depth / 2 + .3, .55), (width, .6, .08), WOOD)
    piece.box((0, depth / 2 - .05, height / 2), (width - .1, .08, height), DARK)  # back panel closes the view through
    for sx in (-1, 1):
        piece.box((sx * (width / 2 - .05), -depth / 2 + .05, height / 2), (.1, .1, height), WOOD)
    piece.tier(height - .1, (width + .2, depth + .2), .32, .03, roof, top_size=(width * .55, depth * .5))
    piece.box((0, -(depth + .2) / 2 - .01, height - .2), (width + .2, .04, .3), valance, 2)


BUILDERS = {
    "yatai_ramen": ramen_stall,
    "yatai_oden": oden_stand,
    "yatai_ramen_far": lambda p: _far(p, 2.7, 1.5, 2.3, roof=ROOF, valance=RED, wall=DARK),
    "yatai_oden_far": lambda p: _far(p, 1.9, 1.15, 2.1, roof=ROOF, valance="2b4a6e", wall=DARK),
}
