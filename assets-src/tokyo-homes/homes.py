"""Tokyo back-street houses on the shared kit palette. +Y runs along the lane; fronts face -Y; origin at ground centre.

Knobs: `medium` drops relief a reader cannot see past about 60 m (lattice slats, roof ribs, gutters, sash bars).
Variant nodes: home_kominka, home_flat, home_shed, home_apartment (and each `_medium`).
Used by: assets-src/tokyo-homes/build.py only. The street-front houses stay in tokyo-afterdark/neighborhood.py.
"""

from kit_pieces import panel

TILE = "3a4250"      # ibushi kawara, smoked grey
RIDGE = "4c5562"
TIMBER = "4a3a2e"
PLASTER = "c9c0ab"
SASH = "8f9598"      # anodised aluminium
GLASS = "2c3a44"
WARM = "d9a868"      # lit shoji / curtain behind glass
GUTTER = "5a6168"
STONE = "8a877e"
LAMP = 2             # "Amber fixtures" in the kit palette


def gable_roof(p, width, depth, eave, ridge, overhang, tile=TILE, wall=PLASTER, ribs=0):
    """Ridge parallel to the front, tiles oversailing plaster gable ends; `ribs` kawara rolls on each slope."""
    x, y, w = width / 2 + overhang, depth / 2 + overhang, width / 2
    p.add([(-x, -y, eave), (x, -y, eave), (x, y, eave), (-x, y, eave), (-x, 0, ridge), (x, 0, ridge),
           (-w, -y, eave), (w, -y, eave), (w, y, eave), (-w, y, eave), (-w, 0, ridge), (w, 0, ridge)],
          [(0, 1, 5, 4), (2, 3, 4, 5), (9, 8, 7, 6), (0, 4, 10, 6), (4, 3, 9, 10), (1, 7, 11, 5), (5, 11, 8, 2)], tile)
    p.add([(w, -y, eave), (w, y, eave), (w, 0, ridge), (-w, y, eave), (-w, -y, eave), (-w, 0, ridge)],
          [(0, 1, 2), (3, 4, 5)], wall)
    p.box((0, 0, ridge + .04), (2 * x - .1, .3, .2), RIDGE)
    lift = .026
    for i in range(ribs):
        a = -x + (i + .5) * 2 * x / ribs
        for sign in (-1, 1):
            p.add([(a - .05, sign * y, eave + lift), (a + .05, sign * y, eave + lift),
                   (a + .04, 0, ridge + lift), (a - .04, 0, ridge + lift)],
                  [(0, 1, 2, 3) if sign < 0 else (3, 2, 1, 0)], "4a5260")


def gutter(p, x0, x1, y, z, pipe_x, front):
    """Half-round eave gutter and its downpipe to the ground."""
    p.box(((x0 + x1) / 2, y, z), (x1 - x0, .13, .13), GUTTER)
    p.box((pipe_x, front - .08, z / 2), (.1, .1, z), GUTTER, caps=False)


def window(p, x, y, z, width, height, glass=GLASS, *, bars=2, medium=False, side=-1, along_y=False):
    panel(p, x, y + side * .01, z, width + .16, height + .16, side, SASH, along_y=along_y)
    panel(p, x, y + side * .025, z, width, height, side, glass, along_y=along_y)
    if not medium:
        for i in range(1, bars):
            panel(p, x - width / 2 + i * width / bars, y + side * .035, z, .05, height, side, SASH, along_y=along_y)


def slats(p, x, y, z, width, height, count, color=TIMBER, side=-1):
    """Koshi lattice: vertical timber slats standing proud of the opening."""
    for i in range(count):
        panel(p, x - width / 2 + (i + .5) * width / count, y + side * .07, z, .045, height, side, color)


def side_windows(p, width, z, glass, medium):
    for side in (-1, 1):
        window(p, -1.0, side * (width / 2 + .005), z, 1.4, 1.0, glass, medium=medium, side=side, along_y=True)


def kominka(p, *, medium=False):
    """Two-storey wooden machiya: koshi lattice front, sliding lattice door, tiled hisashi canopy."""
    width, depth = 7.6, 9.0
    front = -depth / 2
    p.tier(0, (width + .3, depth + .3), .35, .05, STONE)
    p.box((0, 0, 3.12), (width, depth, 5.54), PLASTER)
    panel(p, 0, front - .005, 1.84, width, 2.98, -1, TIMBER)
    gable_roof(p, width, depth, 5.9, 7.45, .62, ribs=0 if medium else 9)
    # The tiled lean-to canopy over the street floor: the entrance roof of the reference alley.
    eave, far, near = width / 2 + .25, front - 1.0, front + .05
    canopy = [(-eave, far, 3.02), (eave, far, 3.02), (eave, far, 3.16), (-eave, far, 3.16), (-eave, near, 3.52), (eave, near, 3.52)]
    p.add(canopy, [(3, 2, 5, 4), (0, 3, 4), (1, 5, 2), (4, 5, 1, 0)], TILE)
    p.add(canopy[:4], [(0, 1, 2, 3)], TIMBER)
    # Ground floor: lattice window bay on the left, the sliding lattice door on the right.
    panel(p, -1.25, front - .02, 1.65, 4.3, 1.9, -1, "6e5a44")
    panel(p, -1.25, front - .03, 1.65, 4.0, 1.6, -1, WARM if not medium else "8a7050")
    panel(p, 2.35, front - .02, 1.35, 1.9, 2.3, -1, "3a2d24")
    panel(p, 2.35, front - .03, 1.42, 1.66, 2.0, -1, "b8955f")
    p.box((0, front - .22, .2), (width, .4, .1), STONE)
    if not medium:
        slats(p, -1.25, front, 1.65, 4.2, 1.82, 26)
        slats(p, 2.35, front, 1.42, 1.66, 2.0, 9)
        panel(p, 2.35, front - .1, 1.42, 1.7, .05, -1, TIMBER)
        gutter(p, -width / 2 - .6, width / 2 + .6, front - .68, 5.85, width / 2 - .2, front)
    # Upper floor: mushiko slit window and a small plaster vent.
    panel(p, -.6, front - .02, 4.6, 3.2, 1.0, -1, TIMBER)
    panel(p, -.6, front - .03, 4.6, 3.0, .82, -1, "6a5340")
    if not medium:
        slats(p, -.6, front, 4.6, 3.0, .82, 14, "d8cfba")
    window(p, 2.6, front, 4.6, .9, .7, WARM, bars=1, medium=medium)
    p.box((3.15, front - .14, 2.35), (.12, .14, .18), "3a3a36")
    p.box((3.15, front - .23, 2.35), (.1, .04, .12), "ffcf8a", LAMP)  # entrance lamp
    side_windows(p, width, 4.5, WARM, medium)
    window(p, 0, -front, 1.7, 2.6, 1.2, GLASS, medium=medium, side=1)


def flat(p, *, medium=False):
    """Contemporary two-storey box: parapet roof, frosted balcony, sliding sashes, corner downpipe."""
    width, depth = 7.0, 8.2
    front = -depth / 2
    siding = "d6d1c5"
    p.tier(0, (width + .2, depth + .2), .3, .02, "9c9a92")
    p.box((0, 0, 3.4), (width, depth, 6.2), siding)
    p.tier(6.5, (width + .1, depth + .1), .45, .02, "bdb8ac")
    p.box((0, 0, 6.97), (width + .16, depth + .16, .08), "7f8286")  # coping
    panel(p, 0, front - .005, 3.45, width, .08, -1, "a9a397")       # floor band
    # Entrance under a thin steel canopy, door and side light.
    p.box((2.0, front - .45, 2.75), (1.8, .9, .08), "60666b")
    panel(p, 2.1, front - .015, 1.35, 1.0, 2.1, -1, "5a4434")
    panel(p, 2.8, front - .015, 1.35, .3, 2.0, -1, WARM)
    p.box((1.35, front - .1, 2.3), (.14, .12, .2), "ffcf8a", LAMP)
    window(p, -1.4, front, 1.6, 3.0, 1.3, GLASS, bars=2, medium=medium)
    # Upper floor: full-width sliding sash behind a frosted balcony.
    window(p, -.3, front, 4.95, 4.6, 1.8, WARM, bars=3, medium=medium)
    p.box((-.3, front - .55, 3.55), (5.2, 1.1, .14), "b7b3a8")
    p.box((-.3, front - 1.08, 4.08), (5.2, .05, .95), "c4cdd0")
    if not medium:
        p.box((-.3, front - 1.08, 4.6), (5.26, .08, .06), SASH)
        for end in (-1, 1):
            p.box((-.3 + end * 2.6, front - .55, 4.08), (.05, 1.1, .95), "c4cdd0")
        p.box((width / 2 - .12, front - .1, 3.45), (.1, .1, 6.9), GUTTER, caps=False)
        p.box((width / 2 - .12, front - .1, 6.75), (.26, .2, .2), GUTTER)  # scupper box
        for z in (1.6, 4.95):
            panel(p, -1.4 if z < 3 else -.3, front - .06, z + (.75 if z < 3 else 1.0), 3.2 if z < 3 else 4.8, .06, -1, "a9a397")
    side_windows(p, width, 4.9, GLASS, medium)
    window(p, 0, -front, 4.9, 2.0, 1.1, WARM, medium=medium, side=1)


def shed(p, *, medium=False):
    """Narrow three-storey infill: mono-pitch standing-seam roof, built-in garage shutter, slit windows."""
    width, depth = 5.6, 8.6
    front = -depth / 2
    siding, roof = "6f7377", "3e4247"
    high, low, over = 9.1, 7.7, .45
    p.tier(0, (width + .2, depth + .2), .25, .02, "9c9a92")
    p.add([(-width / 2, -depth / 2, .25), (width / 2, -depth / 2, .25), (width / 2, depth / 2, .25), (-width / 2, depth / 2, .25),
           (-width / 2, -depth / 2, high - .12), (width / 2, -depth / 2, high - .12), (width / 2, depth / 2, low - .12),
           (-width / 2, depth / 2, low - .12)],
          [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], siding, convex=True)
    x, y = width / 2 + over, depth / 2 + over
    slope = (low - high) / depth
    zf, zb = high + slope * -over, low - slope * -over
    p.add([(-x, -y, zf), (x, -y, zf), (x, y, zb), (-x, y, zb), (-x, -y, zf - .1), (x, -y, zf - .1), (x, y, zb - .1), (-x, y, zb - .1)],
          [(0, 1, 2, 3), (7, 6, 5, 4), (4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3)], roof, convex=True)
    if not medium:
        for i in range(9):
            a = -x + (i + .5) * 2 * x / 9
            p.add([(a - .03, -y, zf + .03), (a + .03, -y, zf + .03), (a + .03, y, zb + .03), (a - .03, y, zb + .03)], [(0, 1, 2, 3)], "565b61")
        gutter(p, -x, x, y + .05, zb - .1, -width / 2 + .15, -front + .18)
        for i in range(12):
            panel(p, -width / 2 + (i + .5) * width / 12, front - .012, 4.6, .03, 8.4, -1, "64686c")
    # Garage shutter and door at street level.
    panel(p, -1.0, front - .02, 1.2, 2.8, 2.3, -1, "9aa0a2")
    if not medium:
        for i in range(10):
            panel(p, -1.0, front - .03, .15 + i * .23, 2.8, .03, -1, "7e8486")
    panel(p, 1.75, front - .02, 1.1, .95, 2.1, -1, "3b3530")
    p.box((1.75, front - .12, 2.35), (.14, .12, .18), "ffcf8a", LAMP)
    window(p, -.2, front, 4.3, 3.4, .5, WARM, bars=2, medium=medium)
    window(p, 1.6, front, 6.9, .5, 1.7, GLASS, bars=1, medium=medium)
    window(p, -1.0, front, 6.9, 1.8, 1.2, GLASS, bars=2, medium=medium)
    p.box((-1.0, front - .45, 6.2), (2.2, .9, .1), "5a5f63")
    if not medium:
        p.box((-1.0, front - .88, 6.75), (2.2, .04, .04), SASH)
        for i in range(9):
            p.box((-2.05 + i * .262, front - .88, 6.47), (.025, .025, .55), SASH, caps=False)
    side_windows(p, width, 4.3, GLASS, medium)


def apartment(p, *, medium=False):
    """Two-storey wooden apato: external corridor and steel stair on the front, balconies at the back."""
    width, depth = 12.4, 7.2
    front = -depth / 2
    wall = "bfb6a2"
    p.tier(0, (width + .2, depth + .2), .3, .02, "9c9a92")
    p.box((0, 0, 3.05), (width, depth, 5.5), wall)
    gable_roof(p, width, depth, 5.8, 6.9, .55, tile="555d66", wall=wall, ribs=0 if medium else 12)
    # Upper corridor slab, posts and railing.
    cy = front - .7
    p.box((0, cy, 2.85), (width, 1.4, .18), "a7a399")
    p.box((0, cy - .67, 3.4), (width, .06, .9), "8c9196")
    for x in (-width / 2 + .2, 0, width / 2 - .2):
        p.box((x, cy - .55, 1.4), (.14, .14, 2.8), "6c7176", caps=False)
    if not medium:
        p.box((0, cy - .67, 3.88), (width + .02, .09, .06), "6c7176")
        for i in range(25):
            panel(p, -width / 2 + (i + .5) * width / 25, cy - .705, 3.38, .03, .85, -1, "6c7176")
    # Four flats a floor: door, kitchen window, meter box.
    for level in (0, 3.0):
        for i in range(4):
            x = -width / 2 + 1.55 + i * 3.1
            panel(p, x - .5, front - .02, level + 1.35, .85, 2.0, -1, "6d6a62")
            window(p, x + .55, front, level + 1.65, .9, .7, WARM if (i + level) % 2 else GLASS, bars=1, medium=medium)
            panel(p, x + .1, front - .03, level + 2.2, .25, .3, -1, "d9d6cc")
    # External steel stair down the right end of the corridor.
    sx = width / 2 + .6
    run = [(sx, cy - 2.6 + i * .25, .1 + i * .2) for i in range(14)]
    for x, y, z in run:
        p.box((x, y, z), (1.0, .26, .05), "5c6166")
    p.beam((sx - .52, cy - 2.75, .05), (sx - .52, cy + .6, 2.9), .07, "5c6166")
    p.beam((sx + .52, cy - 2.75, .05), (sx + .52, cy + .6, 2.9), .07, "5c6166")
    p.box((sx, cy + .45, 2.85), (1.1, 1.3, .14), "a7a399")
    p.box((sx, cy + .45, 1.4), (.12, .12, 2.8), "5c6166", caps=False)
    # Rear balconies with laundry rails.
    for level in (0, 3.0):
        for i in range(4):
            x = -width / 2 + 1.55 + i * 3.1
            window(p, x, -front, level + 1.45, 1.7, 1.8, WARM if i % 2 else GLASS, bars=2, medium=medium, side=1)
            if level:
                p.box((x, -front + .45, level + .1), (2.4, .9, .12), "a7a399")
                p.box((x, -front + .88, level + .6), (2.4, .05, .9), "8c9196")
    if not medium:
        gutter(p, -width / 2 - .55, width / 2 + .55, front - .6, 5.75, -width / 2 - .1, front)
    side_windows(p, width, 4.5, GLASS, medium)
