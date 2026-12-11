"""Tokyo roadside low-rise blocks (0-3,120 m): one parametric builder, three silhouettes, two LODs.

The same three silhouettes as the procedural facades (src/tokyo-roadside-facade.ts), modelled with real relief:
0 shop-house (pitched slate roof, canopy and noren, rear block), 1 apartment (balconies, parapet cap, stair house),
2 office (ribbon windows, floor bands, awning, tall parapet). Knobs: `facade`, `floors`, `medium`.
`medium` keeps the volumes, recessed bays, balconies, canopies, signs and roofs and drops what a reader cannot see
past about 60 m (frames, mullions, railings, pipes, condensers, tank, tile ribs, side windows).

Frame: +X along the street (nominal length 18 m), street face toward -Y, Z up, origin at the block's ground centre.
Everything stays inside the clearance box the game measures (`roadsideBox`, src/tokyo-roadside.ts): |x| <= 9,
|y| <= 6 at the nominal 12 m depth, from -BASE (sunk into the pavement) up to `facade_top`. The street wall stands
PROUD behind the box's street edge so canopies, balconies and signs stay inside it.
Used by: assets-src/tokyo-roadside/build.py only.
"""

from kit_pieces import panel

FLOOR, BASE, PLINTH, SHOP_HEAD = 3.2, .2, .35, 2.4
STAIR, REAR, UNIT_HIGH = 2.4, 3.7, .9
LENGTH, DEPTH, PROUD = 18.0, 12.0, 1.3
HALF, FRONT, BACK = 8.8, -DEPTH / 2 + PROUD, 5.6
GLOW = 1  # "Shop glow" in the delivery palette

WALL = "47453f"          # mean of the procedural tones; the instance tint gives each block its own
WALL_DIM = "3c3b36"
PLINTH_C = "26282a"
FRAME = "1b1d20"
GLASS = "121820"
ROOF = "2a2f36"
RIB = "343a42"
CAP = "5d5a52"
BAND = "6a665d"
METAL = "6f7477"
UNIT = "8c9092"
PIPE = "3a3e42"
TIMBER = "4a3a2e"
SHUTTER = "565a5c"
PANEL = "7d8078"         # balcony fronts: pale frosted panels
AWNINGS = ("1e2a4a", "7a3220", "b6ac92")
SIGNS = ("c9a66a", "b43424", "3a7c96", "c4913e")
LAMPS = ("b07a3a", "a48850", "5a7a96")
SHOPS = ("b88440", "a8864e", "bc7a42")
ROWS = {0: dict(cells=3, pier=.14, sill=1.0, head=2.45, recess=.3),
        1: dict(cells=4, pier=.16, sill=1.1, head=2.5, recess=.35),
        2: dict(cells=6, pier=.05, sill=.9, head=2.55, recess=.25)}


def wall_top(facade, floors):
    return floors * FLOOR + (1.1 if facade == 2 else .6)


def facade_top(facade, floors):
    """Same formula as `facadeTop` in src/tokyo-roadside-facade.ts: the highest part of the block."""
    return wall_top(facade, floors) + (REAR + UNIT_HIGH if facade == 0 else STAIR)


def face(p, x0, x1, z0, z1, y, color, light=0):
    """A street-facing (-Y) quad."""
    panel(p, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, z1 - z0, -1, color, light)


def end(p, x, y0, y1, z0, z1, color, sign):
    """A quad square to the street at `x`, facing +X (sign 1) or -X (sign -1)."""
    corners = [(x, y1, z0), (x, y0, z0), (x, y0, z1), (x, y1, z1)]
    p.add(corners if sign > 0 else corners[::-1], [(0, 1, 2, 3)], color)


def flat(p, x0, x1, y0, z0, y1, z1, color, up=True):
    corners = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)]
    p.add(corners if up else corners[::-1], [(0, 1, 2, 3)], color)


def opening(p, x0, x1, z0, z1, y, recess, color, light, frames):
    """A window or shop bay set back `recess` behind four reveals, glazed at the back, framed when `frames`."""
    back = y + recess
    end(p, x0, y, back, z0, z1, WALL_DIM, 1)
    end(p, x1, y, back, z0, z1, WALL_DIM, -1)
    flat(p, x0, x1, y, z0, back, z0, CAP, up=True)
    flat(p, x0, x1, y, z1, back, z1, WALL_DIM, up=False)
    if color:  # None: the caller tiles the back itself
        face(p, x0, x1, z0, z1, back, color, light)
    if not frames:
        return
    t, f = .06, back - .08
    for z in (z0, z1 - t):
        face(p, x0, x1, z, z + t, f, FRAME)
    for x in (x0, x1 - t, (x0 + x1) / 2 - t / 2):
        face(p, x, x + t, z0 + t, z1 - t, f, FRAME)
    p.box(((x0 + x1) / 2, y - .08, z0 - .04), (x1 - x0 + .16, .16, .08), CAP)  # projecting sill


def wall_with_bays(p, z0, z1, bays, y=FRONT):
    """The street wall between z0 and z1 with holes for `bays` ([(x0, x1, sill, head), ...])."""
    xs = [-HALF] + [edge for x0, x1, _, _ in bays for edge in (x0, x1)] + [HALF]
    low, high = min(b[2] for b in bays), max(b[3] for b in bays)
    face(p, -HALF, HALF, z0, low, y, WALL)
    face(p, -HALF, HALF, high, z1, y, WALL)
    for i in range(0, len(xs), 2):
        if xs[i + 1] - xs[i] > 1e-3:
            face(p, xs[i], xs[i + 1], low, high, y, WALL)


def pick(options, seed, salt):
    return options[(seed * 7 + salt * 13) % len(options)]


def body(p, facade, floors, medium):
    top = wall_top(facade, floors)
    for sign in (-1, 1):
        end(p, sign * HALF, FRONT, BACK, -BASE, top, WALL_DIM, sign)
    if facade:
        flat(p, -HALF, HALF, FRONT, top, BACK, top, ROOF)
    if not medium:
        for x in (-HALF + .12, HALF - .12):  # downpipes at the street corners, open to the wall behind
            a, b, y0, y1 = x - .06, x + .06, FRONT - .15, FRONT - .03
            corners = [(a, y0, PLINTH), (b, y0, PLINTH), (b, y1, PLINTH), (a, y1, PLINTH),
                       (a, y0, top), (b, y0, top), (b, y1, top), (a, y1, top)]
            p.add(corners, [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], PIPE)
        for sign in (-1, 1):  # a narrow window per upper floor on each end wall
            for floor in range(1, floors):
                z = floor * FLOOR + 1.1
                corners = [(sign * (HALF + .08), y, zz) for y, zz in ((-.6, z), (.6, z), (.6, z + 1.2), (-.6, z + 1.2))]
                p.add(corners if sign < 0 else corners[::-1], [(0, 1, 2, 3)], GLASS)


def ground_floor(p, facade, seed, medium):
    units = [(-8.0, -.4), (.4, 8.0)] if facade == 1 else [(-7.4, 7.4)]
    if medium:
        face(p, -HALF, HALF, -BASE, PLINTH, FRONT, PLINTH_C)
    else:
        p.box((0, FRONT - .05, (PLINTH - BASE) / 2), (2 * HALF, .1, PLINTH + BASE), PLINTH_C)
    face(p, -HALF, HALF, SHOP_HEAD, FLOOR, FRONT - .02, BAND)  # fascia
    bays = []
    for index, (x0, x1) in enumerate(units):
        glow = pick(SHOPS, seed, index)
        shuttered = facade == 1 and index == 1
        bays.append((x0, x1, PLINTH, SHOP_HEAD))
        opening(p, x0, x1, PLINTH, SHOP_HEAD, FRONT, .25, SHUTTER if shuttered else glow, 0 if shuttered else GLOW,
                frames=False)
        if shuttered:
            if not medium:
                for k in range(1, 16):
                    z = PLINTH + k * (SHOP_HEAD - PLINTH) / 16
                    face(p, x0, x1, z - .02, z + .02, FRONT + .17, FRAME)
            continue
        if medium:
            continue
        count = round((x1 - x0) / 1.4)
        for k in range(1, count):  # dark mullions between the lit glazing
            x = x0 + k * (x1 - x0) / count
            face(p, x - .05, x + .05, PLINTH, SHOP_HEAD, FRONT + .17, FRAME)
        face(p, x0, x1, 1.0, 1.06, FRONT + .11, FRAME)  # transom rail, proud of the mullions it crosses
    wall_with_bays(p, PLINTH, SHOP_HEAD, bays)


def signs(p, facade, floors, seed, medium):
    glow = pick(SIGNS, seed, 3)
    if facade == 0:
        board = (-7.6, -3.2, 2.5, 2.95, FRONT - 1.17)
    elif facade == 1:
        board = (-6.4, -2.2, 2.6, 3.0, FRONT - .33)
    else:
        board = (-5.0, 1.0, 2.84, 3.14, FRONT - .45)  # in front of the floor band (FRONT - .3)
    x0, x1, z0, z1, y = board
    p.box(((x0 + x1) / 2, y + .06, (z0 + z1) / 2), (x1 - x0, .12, z1 - z0), glow, GLOW)  # a lit light box
    if not medium:  # dark lettering strokes across the board
        for k in range(4):
            a = x0 + .35 + k * (x1 - x0 - .7) / 4
            face(p, a, a + (x1 - x0) / 7, z0 + .1, z1 - .1, y - .08, FRAME)  # channel letters
    # A blade sign square to the street at one end, high on the wall.
    high, x = wall_top(facade, floors) - 1, HALF - .3
    blade = pick(SIGNS, seed, 5)
    for sign in (-1, 1):
        corners = [(x + sign * .06, y_, z) for y_, z in ((FRONT - .05, 3.5), (FRONT - 1.0, 3.5), (FRONT - 1.0, high),
                                                         (FRONT - .05, high))]
        p.add(corners if sign > 0 else corners[::-1], [(0, 1, 2, 3)], blade, GLOW)
    if not medium:
        for z in (high + .06, 3.44):
            p.box((x, FRONT - .55, z), (.16, 1.0, .12), FRAME)


def awning(p, facade, seed, medium):
    cloth = pick(AWNINGS, seed, 7)
    if facade == 0:
        flat(p, -8.6, 8.6, FRONT, 2.98, FRONT - 1.1, 2.58, ROOF, up=False)  # top (y runs toward the street)
        flat(p, -8.6, 8.6, FRONT, 2.86, FRONT - 1.1, 2.46, TIMBER)  # soffit
        face(p, -8.6, 8.6, 2.46, 2.58, FRONT - 1.1, ROOF)
        face(p, -1.8, 3.2, 1.6, 2.64, FRONT - .25, cloth)  # noren
        if not medium:
            for k in range(1, 5):
                x = -1.8 + k * 1.0
                face(p, x - .03, x + .03, 1.6, 2.64, FRONT - .33, FRAME)  # noren splits
            for k in range(-8, 9, 2):  # canopy rafters under the slab
                p.box((k, FRONT - .55, 2.4), (.08, 1.1, .1), TIMBER)
    elif facade == 1:
        face(p, -8.0, 8.0, 2.5, 3.05, FRONT - .18, cloth)
    else:
        flat(p, -7.0, 7.0, FRONT, 2.75, FRONT - 1.25, 2.18, cloth, up=False)
        flat(p, -7.0, 7.0, FRONT, 2.75, FRONT - 1.25, 2.18, cloth)  # the underside of the same cloth
        face(p, -7.0, 7.0, 1.92, 2.18, FRONT - 1.25, cloth)
        if not medium:
            for sign in (-1, 1):
                p.box((sign * 6.9, FRONT - .65, 2.45), (.05, 1.2, .05), METAL)


def upper_floors(p, facade, floors, seed, medium):
    row = ROWS[facade]
    cells, margin = row["cells"], .9
    width = (2 * (HALF - margin)) / cells
    top = wall_top(facade, floors)
    for floor in range(1, floors):
        z = floor * FLOOR
        sill, head = z + row["sill"], z + row["head"]
        bays = []
        if medium:  # one recessed band per floor, piers tiled at its back between the panes (as the fallback draws it)
            a0, a1, back = -HALF + margin, HALF - margin, FRONT + row["recess"]
            opening(p, a0, a1, sill, head, FRONT, row["recess"], None, 0, frames=False)
            bays.append((a0, a1, sill, head))
        for cell in range(cells):
            left = -HALF + margin + cell * width
            x0, x1 = left + row["pier"] * width, left + (1 - row["pier"]) * width
            lit = (seed * 3 + floor * 5 + cell * 7) % 5 < 2
            color = pick(LAMPS, seed + floor, cell) if lit else GLASS
            if medium:
                face(p, x0, x1, sill, head, back, color, GLOW if lit else 0)
                for pa, pb in ((left, x0), (x1, left + width)):
                    face(p, pa, pb, sill, head, back, WALL_DIM)
                continue
            bays.append((x0, x1, sill, head))
            opening(p, x0, x1, sill, head, FRONT, row["recess"], color, GLOW if lit else 0, frames=True)
            if facade == 0 and not medium and not lit:
                for k in (1, 2, 4, 5):  # shoji-like lattice in the frame's plane, between its rails and mullion
                    a = x0 + k * (x1 - x0) / 6
                    face(p, a - .02, a + .02, sill + .06, head - .06, FRONT + row["recess"] - .08, TIMBER)
        wall_with_bays(p, z, top if floor == floors - 1 else z + FLOOR, bays)
        if facade == 1:
            balcony(p, z, medium)
        elif facade == 2:
            p.box((0, FRONT - .15, z), (2 * HALF + .1, .3, .26), BAND)
    if floors == 1:
        face(p, -HALF, HALF, FLOOR, top, FRONT, WALL)


def balcony(p, z, medium):
    """A slab with a pale front panel; at High a top rail, unit dividers and a condenser per flat."""
    y = FRONT - 1.1
    if medium:  # the slab's top and soffit; its edges hide behind the panel
        flat(p, -8.2, 8.2, FRONT, z + .12, y, z + .12, CAP, up=False)
        flat(p, -8.2, 8.2, FRONT, z - .02, y, z - .02, CAP, up=True)
    else:
        p.box((0, FRONT - .55, z + .05), (16.4, 1.1, .14), CAP)
    face(p, -8.2, 8.2, z + .12, z + 1.05, y, PANEL)
    for sign in (-1, 1):
        end(p, sign * 8.2, y, FRONT, z + .12, z + 1.05, PANEL, sign)
    if medium:
        return
    p.box((0, y - .03, z + 1.1), (16.5, .08, .08), METAL)
    for x in (-4.1, 0, 4.1):
        p.box((x, FRONT - .6, z + 1.0), (.08, .8, 1.8), PANEL)
    for x in (-6.2, -2.0, 2.2, 6.4):
        p.box((x, FRONT - .45, z + .45), (.8, .32, .6), UNIT)


def roof(p, facade, floors, medium):
    top = wall_top(facade, floors)
    if facade == 0:
        ridge, peak, eave = (FRONT + BACK) / 2, top + 2.1, top - .25
        y0, y1 = FRONT - .7, BACK + .4
        p.add([(-9, y0, eave), (9, y0, eave), (9, ridge, peak), (-9, ridge, peak)], [(0, 1, 2, 3)], ROOF)
        p.add([(9, y1, eave), (-9, y1, eave), (-9, ridge, peak), (9, ridge, peak)], [(0, 1, 2, 3)], ROOF)
        face(p, -9, 9, eave - .12, eave, y0, FRAME)  # fascia board
        for sign in (-1, 1):
            under = lambda y, low: eave + (peak - eave) * (y - low) / (ridge - low) - .02
            corners = [(sign * HALF, FRONT, top), (sign * HALF, BACK, top),
                       (sign * HALF, ridge + .3, under(ridge + .3, y1)), (sign * HALF, ridge - .3, under(ridge - .3, y0))]
            p.add(corners if sign < 0 else [corners[0], corners[3], corners[2], corners[1]], [(0, 1, 2, 3)], WALL_DIM)
        p.box((0, ridge, peak + .05), (18, .3, .2), RIB)
        if not medium:
            for k in range(-8, 9):
                for y_a, y_b in ((y0, ridge), (y1, ridge)):
                    za = eave + .08
                    p.add([(k - .05, y_a, za), (k + .05, y_a, za), (k + .04, y_b, peak + .08), (k - .04, y_b, peak + .08)],
                          [(0, 1, 2, 3) if y_a < y_b else (3, 2, 1, 0)], RIB)
            p.box((0, y0 - .1, eave - .1), (18, .14, .14), PIPE)  # eave gutter, hung in front of the fascia
        return
    lip = .5 if facade == 2 else .35
    p.box((0, FRONT - lip / 2 + .15, top - .07), (2 * HALF + .2, lip + .3, .44), CAP)
    if not medium:
        p.box((0, BACK - .1, top + .4), (2 * HALF, .2, .8), CAP)  # rear parapet
        for x in (-HALF + .1, HALF - .1):
            p.box((x, (FRONT + BACK - .2) / 2, top + .4), (.2, BACK - .2 - FRONT, .8), CAP)


def rooftop(p, facade, floors, seed, medium):
    top = wall_top(facade, floors)
    if facade == 0:
        x0, x1, y0, y1 = 0.0, 8.0, (FRONT + BACK) / 2 + .6, BACK - .3
        lid = top + REAR
        p.box(((x0 + x1) / 2, (y0 + y1) / 2, (top + lid) / 2), (x1 - x0, y1 - y0, lid - top), WALL_DIM)
        for k in range(3):
            x = x0 + 1.2 + k * 2.6
            lit = (seed + k) % 3 == 0
            face(p, x, x + 1.4, top + 1.6, top + 2.8, y0 - .08, pick(LAMPS, seed, k) if lit else GLASS, GLOW if lit else 0)
        p.box((x1 - 1.4, y0 + 1.1, lid + UNIT_HIGH / 2), (1.2, 1.0, UNIT_HIGH), UNIT)
        if not medium:
            p.box((x0 + .6, y0 + 1.0, lid + .45), (.9, .7, .9), UNIT)
            p.box(((x0 + x1) / 2, y0 + .05, lid + .05), (x1 - x0 + .2, .2, .1), CAP)
        return
    x0, x1 = -5.0, -.4
    y0, y1 = FRONT + 2.6, BACK - 1.2
    p.box(((x0 + x1) / 2, (y0 + y1) / 2, top + STAIR / 2), (x1 - x0, y1 - y0, STAIR), WALL_DIM)
    face(p, x0 + .6, x0 + 1.6, top, top + 2.1, y0 - .08, FRAME)  # stair-house door
    face(p, x0 + .5, x0 + 1.7, top + 2.15, top + 2.25, y0 - .08, pick(LAMPS, seed, 9), GLOW)  # door lamp
    p.box((2.0, FRONT + 1.9, top + UNIT_HIGH / 2), (1.4, 1.0, UNIT_HIGH), UNIT)
    if medium:
        return
    p.box((3.6, FRONT + 1.9, top + .35), (.9, .8, .7), UNIT)
    tank = (5.6, (FRONT + BACK) / 2 + 1.0)
    for dx in (-.5, .5):
        for dy in (-.5, .5):
            p.box((tank[0] + dx, tank[1] + dy, top + .45), (.1, .1, .9), METAL)
    p.cylinder(tank[0], tank[1], top + .9, .75, STAIR - .9 - .1, METAL, sides=10)


def roadside_block(p, facade, floors, *, seed=0, medium=False):
    body(p, facade, floors, medium)
    ground_floor(p, facade, seed, medium)
    awning(p, facade, seed, medium)
    signs(p, facade, floors, seed, medium)
    upper_floors(p, facade, floors, seed, medium)
    roof(p, facade, floors, medium)
    rooftop(p, facade, floors, seed, medium)
