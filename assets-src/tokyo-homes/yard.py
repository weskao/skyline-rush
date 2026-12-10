"""Lot edges, gardens and the lane surface between Tokyo back-street houses. Lengths run along X; origin at ground centre.

Knobs: none yet; per-instance yaw, scale and tint vary them at placement (src/tokyo-homes.ts).
Variant nodes: wall_block, wall_board, wall_gate, garden_pine, garden_maple, garden_hedge, alley_lane.
Used by: assets-src/tokyo-homes/build.py only.
"""

from kit_pieces import panel

from homes import STONE, TILE, TIMBER

BLOCK = "a4a198"     # concrete masonry unit
CAP = "8d8b84"
LEAF = "34502f"


def wall_block(p):
    """6 m concrete block wall: footing, seven 0.2 m courses, two perforated vent blocks, a coping."""
    length, height = 6.0, 1.45
    p.box((0, 0, .05), (length + .1, .32, .1), STONE)
    p.box((0, 0, .1 + height / 2), (length, .15, height), BLOCK)
    p.box((0, 0, .14 + height), (length + .04, .2, .08), CAP)
    for side in (-1, 1):
        for row in range(1, 7):
            panel(p, 0, side * .076, .1 + row * .2, length, .018, side, "8f8c84")
        for course in range(7):
            for i in range(8):
                x = -length / 2 + (i + .5 + (course % 2) * .5) * length / 8
                if abs(x) < length / 2 - .1:
                    panel(p, x, side * .077, .2 + course * .2, .016, .19, side, "8f8c84")
        for x in (-1.2, 1.6):
            panel(p, x, side * .078, 1.1, .38, .19, side, "4f4f4b")
            panel(p, x, side * .079, 1.1, .05, .19, side, BLOCK)


def wall_board(p):
    """6 m cedar board fence on a low block base, three posts."""
    length = 6.0
    p.box((0, 0, .2), (length, .16, .4), BLOCK)
    for x in (-length / 2 + .05, 0, length / 2 - .05):
        p.box((x, 0, 1.0), (.1, .1, 1.4), "3d3027")
    for i in range(8):
        p.box((0, 0, .52 + i * .155), (length, .04, .12), "6b5240" if i % 2 else "5d4636")


def wall_gate(p):
    """Gate between two timber posts under a small tiled roof, its sliding lattice leaves closed."""
    width = 2.6
    for x in (-width / 2, width / 2):
        p.box((x, 0, 1.15), (.2, .2, 2.3), TIMBER)
        p.box((x * 1.45, 0, .75), (.7, .18, 1.5), BLOCK)
    p.box((0, 0, 2.2), (width + .2, .18, .18), TIMBER)
    x, y = width / 2 + .45, .55
    p.add([(-x, -y, 2.45), (x, -y, 2.45), (x, y, 2.45), (-x, y, 2.45), (-x, 0, 2.9), (x, 0, 2.9)],
          [(0, 1, 5, 4), (2, 3, 4, 5), (3, 2, 1, 0), (0, 4, 3), (1, 2, 5)], TILE, convex=True)
    p.box((0, 0, 2.33), (width + .3, .5, .12), "3a2d24")
    for side in (-1, 1):
        panel(p, 0, side * .03, 1.05, width - .2, 1.9, side, "8a6b4c")
        for i in range(11):
            panel(p, -width / 2 + .1 + (i + .5) * (width - .2) / 11, side * .05, 1.05, .05, 1.9, side, "3a2d24")


def cloud(p, x, y, z, radius, height, color=LEAF):
    p.tier(z, (radius * 2, radius * 1.6), height, radius * .55, color, top_size=(radius * 1.5, radius * 1.1))


def garden_pine(p):
    """Cloud-pruned black pine: a leaning trunk, four flat needle pads."""
    p.cylinder(0, 0, 0, .17, .3, "4b3b30", top=.14, sides=6)
    p.beam((0, 0, .2), (.35, .15, 1.6), .26, "4b3b30")
    p.beam((.35, .15, 1.6), (-.2, .05, 2.8), .2, "4b3b30")
    for (x, y, z, r) in ((.9, .2, 1.5, .8), (-.6, 0, 2.1, .9), (.3, .1, 2.6, .75), (-.2, .05, 3.2, .55)):
        p.beam((x * .2, y * .2, z - .1), (x * .85, y, z), .08, "4b3b30")
        cloud(p, x, y, z, r, .38)


def garden_maple(p):
    """Japanese maple: forked trunk and a low spread of red and green leaf clumps."""
    p.beam((0, 0, 0), (0, 0, 1.3), .2, "51463c")
    for tip in ((.9, .3, 2.4), (-.8, -.2, 2.5), (.1, -.6, 2.9)):
        p.beam((0, 0, 1.25), tip, .12, "51463c")
    for i, (x, y, z, r) in enumerate(((.9, .3, 2.5, 1.0), (-.8, -.2, 2.6, 1.05), (.1, -.6, 3.0, .95), (0, .4, 3.3, .8))):
        leaf = "a8452e" if i % 2 == 0 else "7f6a2f"
        p.cylinder(x, y, z - .45, r * .5, .45, leaf, top=r, sides=7)   # lozenge clump: flares out,
        p.cylinder(x, y, z, r, .5, leaf, top=r * .35, sides=7)         # then tapers to a soft crown


def garden_hedge(p):
    """Clipped privet hedge with a round shrub at each end and a stone lantern stub."""
    p.tier(0, (3.0, .8), 1.15, .25, LEAF, top_size=(2.8, .6))
    for x in (-1.75, 1.75):
        p.cylinder(x, 0, 0, .5, .95, "3d5a34", top=.3, sides=7)
    p.box((0, -.75, .3), (.32, .32, .6), STONE)
    p.box((0, -.75, .72), (.5, .5, .2), STONE)


def alley_lane(p):
    """3.2 m paved lane, 12 m long down +Y, a covered U-gutter on each edge: the drainage of the reference alley."""
    half, length, z = 1.6, 12.0, .03
    y0, y1 = -length / 2, length / 2

    def quad(x0, x1, ya, yb, height, color):
        p.add([(x0, ya, height), (x1, ya, height), (x1, yb, height), (x0, yb, height)], [(0, 1, 2, 3)], color)

    quad(-half + .32, half - .32, y0, y1, z, "4b4d4f")
    for side in (-1, 1):
        a, b = sorted((side * (half - .32), side * half))
        quad(a, b, y0, y1, z + .015, "a6a399")
        for i in range(6):
            y = y0 + (i + .5) * length / 6
            quad(a + .04, b - .04, y - .3, y + .3, z + .02, "3a3c3d")
