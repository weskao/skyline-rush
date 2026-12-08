"""Shared Tokyo small species, one parametric builder each (prop-reuse.md): red paper lantern, noren curtain, vending
machine, outdoor AC unit, potted plant, menu board and shop sign. Stalls (stalls.py) and the coordinator's building
attachments call the same builders; none is copied.

Frame (kit convention, metres, Blender Z up): the front faces -Y (glTF +Z), width runs along X. Every builder takes `at`
(x, y, z) so a stall can compose it, and the node's own origin is the contact it is placed by:
  ground origin: vending_machine, potted_plant, menu_board (centre of the footprint, z 0 on the pavement)
  mount origin:  paper_lantern (the hook, body hangs below z 0), noren_curtain (centre of the rod, leaves hang below),
                 shop_sign (the wall bracket's top, wall plane at y +0), ac_unit (centre of its feet, wall plane at y +0:
                 the wall is behind the unit, at +Y)

Knobs / variant nodes (build.py names them):
  paper_lantern(radius, height, band, lit)      paper_lantern, paper_lantern_round
  noren_curtain(width, drop, leaves, color)     noren_curtain, noren_curtain_short
  vending_machine(units, width, height, ...)    vending_machine, vending_machine_wide
  ac_unit(width, height, pipe)                  ac_unit
  potted_plant(pot, crown, tall)                potted_plant, potted_plant_tall
  menu_board(width, height)                     menu_board
  shop_sign(width, height)                      shop_sign, shop_sign_wide
Used by: stalls.py, build.py; runtime placement src/tokyo-yatai-plan.ts.
"""

from math import cos, pi, sin

from mathutils import Euler

from kit_pieces import panel

AMBER, VERMILION, CYAN = 2, 3, 1  # kit palette indices (kit_geometry.PALETTE order)


def _two_sided(piece, corners, color, light=0):
    piece.add(corners, [(0, 1, 2, 3), (3, 2, 1, 0)], color, light)


def paper_lantern(piece, *, at=(0, 0, 0), radius=.2, height=.52, band="1c1a19", lit=VERMILION, glyphs=True, round_=False):
    """Chochin hung from its hook: ribbed paper barrel between two black caps. `round_` is the squat spherical one."""
    x, y, z = at
    top = z - .09
    piece.box((x, y, z - .03), (.02, .02, .06), band)  # hook and cord
    body = height * (.8 if round_ else 1)
    r = radius * (1.3 if round_ else 1)
    piece.cylinder(x, y, top - .03, r * .62, .03, band, sides=8)
    low = top - .03 - body
    # Three tapered barrel sections make the belly; ribs are slightly wider thin rings.
    cuts = (0, .3, .7, 1) if not round_ else (0, .25, .75, 1)
    swell = (.74, 1, 1, .74) if not round_ else (.6, 1, 1, .6)
    for i in range(3):
        z0, z1 = low + body * cuts[i], low + body * cuts[i + 1]
        piece.cylinder(x, y, z0, r * swell[i], z1 - z0, "e0452b", top=r * swell[i + 1], sides=8, light=lit)
    for fraction in (.2, .4, .6, .8):
        piece.cylinder(x, y, low + body * fraction - .006, r * (1.02 if .25 < fraction < .75 else .9), .012, "7e1f12", sides=8)
    piece.cylinder(x, y, low - .03, r * .62, .03, band, sides=8)
    if glyphs:  # white painted characters: three bars down the front face
        for i, w in enumerate((.09, .12, .08)):
            panel(piece, x, y - r - .004, low + body * (.68 - i * .2), w * r / .2, body * .13, -1, "f3e6c9", AMBER)
    return low


def noren_curtain(piece, *, at=(0, 0, 0), width=1.8, drop=.8, leaves=4, color="26335c", trim="d8ceb4", crest=True):
    """Split cloth hung from a rod: `leaves` panels with a gap between each and a ragged hem."""
    x, y, z = at
    piece.beam((x - width / 2 - .05, y, z), (x + width / 2 + .05, y, z), .035, "3a2c20")
    leaf = width / leaves
    for i in range(leaves):
        cx = x - width / 2 + leaf * (i + .5)
        hem = drop * (1 - .05 * ((i * 7) % 3))
        w = leaf * .9
        _two_sided(piece, [(cx - w / 2, y, z - hem), (cx + w / 2, y, z - hem), (cx + w / 2, y, z - .03), (cx - w / 2, y, z - .03)], color)
        panel(piece, cx, y - .002, z - hem + .03, w, .05, -1, trim)  # hem stitch
        piece.box((cx, y, z - .03), (.03, .03, .05), "3a2c20")  # loop tab
    if crest:
        panel(piece, x - leaf / 2 * (leaves % 2 == 0), y - .003, z - drop * .5, leaf * .5, drop * .28, -1, trim)


def vending_machine(piece, *, at=(0, 0, 0), units=1, width=.78, depth=.72, height=1.83, body="bcbcb0", accent="d16d54", bottles=("e6b26e", "81ac9b", "e5cbae")):
    """Drinks machine on adjustable feet: lit product window, coin panel and the outlet flap (reference: curb-utility-detail)."""
    x, y, z = at
    for unit in range(units):
        cx = x + (unit - (units - 1) / 2) * (width + .03)
        tone = accent if unit % 2 == 0 else "5d8fa6"
        piece.tier(z + .05, (width, depth), height - .05, .05, body, at=(cx, y))
        for fx in (-width * .4, width * .4):
            piece.box((cx + fx, y, z + .025), (.07, .07, .05), "4a4f52")
        fy = y - depth / 2
        piece.box((cx - .06, fy - .012, z + height * .66), (width * .78, .03, height * .45), "343c45")
        panel(piece, cx - .06, fy - .03, z + height * .66, width * .72, height * .4, -1, "fff1c8", AMBER)
        for row, shade in enumerate(bottles):
            for column in range(4):
                panel(piece, cx - .06 + (column - 1.5) * width * .17, fy - .035, z + height * (.8 - row * .12), width * .1, height * .08, -1, shade if (row + column) % 2 else tone, AMBER)
        panel(piece, cx - .06, fy - .03, z + height * .93, width * .78, height * .08, -1, tone)  # header band
        piece.box((cx + width * .34, fy - .012, z + height * .55), (.1, .03, .24), "606a70")  # coin and buttons
        piece.box((cx - .06, fy - .015, z + .3), (width * .55, .035, .17), "2d353d")  # outlet flap


def ac_unit(piece, *, at=(0, 0, 0), width=.78, height=.55, depth=.3, pipe=1.4, body="d8d2c0"):
    """Outdoor condenser on two concrete feet, its fan grille facing -Y and a pipe run up the wall behind (+Y)."""
    x, y, z = at
    for fx in (-width * .35, width * .35):
        piece.box((x + fx, y - depth / 2, z + .04), (.1, depth * .8, .08), "8a867c")
    piece.tier(z + .08, (width, depth), height, .035, body, at=(x, y - depth / 2))
    fy = y - depth
    cx, cz, fr = x - width * .12, z + .08 + height * .5, height * .42
    piece.cylinder(cx, fy - .006, cz - fr, fr, .012, "3a3f42", sides=8)
    for ring, ratio in enumerate((1, .62, .28)):
        piece.cylinder(cx, fy - .012 - ring * .004, cz - fr * ratio, fr * ratio, .008, "7d8184", sides=8)
    piece.box((x + width * .33, fy - .01, cz), (width * .22, .02, height * .8), "b9b3a2")  # side vent
    if pipe:
        piece.beam((x + width * .3, y - .05, z + .08 + height * .3), (x + width * .3, y - .05, z + pipe), .07, body)
        piece.box((x + width * .3, y - .06, z + pipe), (.13, .1, .16), "b9b3a2")


def potted_plant(piece, *, at=(0, 0, 0), pot=.26, pot_height=.42, crown=.55, tall=False, leaf="4f6948", clay="a8a088"):
    """Glazed pot with a clipped shrub (tall: a thin trunk and two tufts, the reference's courtyard tree)."""
    x, y, z = at
    piece.cylinder(x, y, z, pot * .75, pot_height, clay, top=pot, sides=8)
    piece.cylinder(x, y, z + pot_height, pot * .95, .03, "6b6454", sides=8)
    piece.cylinder(x, y, z + pot_height + .02, pot * .86, .03, "3d3a2e", sides=8)
    base = z + pot_height + .05
    if tall:
        piece.beam((x, y, base), (x + .02, y, base + .8), .035, "5a4a3a")
        for dz, size, tone in ((.7, crown * .9, leaf), (1.05, crown * .6, "5d7a52")):
            piece.tier(base + dz, (size, size), size * .7, size * .22, tone, top_size=(size * .35, size * .35), at=(x, y))
    else:
        for dz, size, tone in ((0, crown, "354d3b"), (crown * .35, crown * .78, leaf), (crown * .62, crown * .45, "5d7a52")):
            piece.tier(base + dz, (size, size * .9), size * .55, size * .22, tone, top_size=(size * .5, size * .45), at=(x, y))


def menu_board(piece, *, at=(0, 0, 0), width=.52, height=.95, lines=5, chalk="ece3c8"):
    """Sandwich board on the pavement: slate face with lit text bars, wooden frame, A-frame back leg."""
    x, y, z = at
    lean = Euler((.12, 0, 0)).to_matrix()
    piece.box((x, y - .02, z + height / 2), (width, .035, height), "3c2d20", rotation=lean)
    piece.box((x, y - .042, z + height / 2), (width - .06, .01, height - .08), "23292b", rotation=lean)
    for i in range(lines):
        w = width * (.6 if i % 2 else .78) - .06
        panel(piece, x - (width - .06 - w) / 2 + .02, y - .055 + i * .004, z + height * (.82 - i * .13), w, .028, -1, chalk, AMBER if i == 0 else 0)
    piece.beam((x - width * .38, y + .02, z + .02), (x - width * .38, y + .2, z + height * .95), .03, "3c2d20")
    piece.beam((x + width * .38, y + .02, z + .02), (x + width * .38, y + .2, z + height * .95), .03, "3c2d20")


def shop_sign(piece, *, at=(0, 0, 0), width=.45, height=1.5, tone="b45441", glow=CYAN):
    """Lit blade sign on a wall bracket (tall) or a lamp-box fascia (wide): bracket, frame, coloured field, lit glyph bars."""
    x, y, z = at
    piece.box((x, y - .13, z - .03), (.05, .26, .05), "3a3f42")
    piece.box((x, y - .27, z - height / 2 - .05), (width, .14, height), "2f3538")
    panel(piece, x, y - .345, z - height / 2 - .05, width * .86, height * .92, -1, tone)
    bars = 4 if height > width else 3
    for i in range(bars):
        panel(piece, x, y - .352, z - height * (.2 + i * .2), width * (.56 if i % 2 else .66), height * .09, -1, "f4ead0", glow)
