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
  paper_lantern(radius, height, band, inscription) paper_lantern, paper_lantern_round
  noren_curtain(width, drop, leaves, color, inscription) noren_curtain, noren_curtain_short
  vending_machine(units, width, height, ...)    vending_machine, vending_machine_wide
  ac_unit(width, height, pipe)                  ac_unit
  potted_plant(pot, crown, tall)                potted_plant, potted_plant_tall
  menu_board(width, height)                     menu_board
  shop_sign(width, height)                      shop_sign, shop_sign_wide
Used by: stalls.py, build.py; runtime placement src/tokyo-yatai-plan.ts.
"""

from math import cos, pi, sin

from mathutils import Euler

from kit_geometry import srgb
from kit_pieces import panel
from lettering import glyph

AMBER, CYAN = 2, 1  # kit palette indices (kit_geometry.PALETTE order)
PAPER = 6


def _two_sided(piece, corners, color, light=0):
    piece.add(corners + corners, [(0, 1, 2, 3), (7, 6, 5, 4)], color, light)


def paper_lantern(piece, *, at=(0, 0, 0), radius=.2, height=.52, band="1c1a19", glyphs=True, round_=False,
                  inscription=""):
    """Chochin hung from its hook: ribbed paper barrel between two black caps. `round_` is the squat spherical one."""
    x, y, z = at
    top = z - .09
    piece.box((x, y, z - .03), (.02, .02, .06), band)  # hook and cord
    body = height * (.8 if round_ else 1)
    r = radius * (1.3 if round_ else 1)
    low = top - .03 - body
    _ribbed_paper(piece, x, y, low, r, body, inscription, band)
    if glyphs and not inscription:
        for i, w in enumerate((.09, .12, .08)):
            panel(piece, x, y - r - .004, low + body * (.68 - i * .2), w * r / .2, body * .13, -1, "2c201b")
    return low


def _ribbed_paper(piece, x, y, low, radius, height, inscription, band):
    # The shared octagonal shell includes the collars, the outer paper and the shoulder ribs.
    edge = .03 / height
    lower, upper = (.12, .88) if inscription else (.27, .75)
    rings = ((-edge, .62), (0, .62), (lower, 1.02), (upper, 1.02), (1, .62), (1 + edge, .62))
    for i, ((z0, r0), (z1, r1)) in enumerate(zip(rings, rings[1:])):
        points = [(x + radius * r * cos(i * pi / 4), y + radius * r * sin(i * pi / 4), low + z * height)
                  for z, r in ((z0, r0), (z1, r1)) for i in range(8)]
        faces = [(i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8)]
        collar = i in (0, len(rings) - 2)
        if i == 0:
            faces.append(tuple(reversed(range(8))))
        if i == len(rings) - 2:
            faces.append(tuple(range(8, 16)))
        paper = "f24533" if i == 2 else "d52e2b"
        piece.add(points, faces, band if collar else paper, 0 if collar else PAPER)

    def surface(px, pz):
        t = (pz - low) / height
        for (z0, r0), (z1, r1) in zip(rings, rings[1:]):
            if z0 <= t <= z1:
                r = r0 + (r1 - r0) * (t - z0) / (z1 - z0)
                return y - radius * r + abs(px - x) * .4142 - .004
        return y - radius

    # Keep the ink across the broad middle band so it reads from the street.
    step = height * .76 / len(inscription) if inscription else 0
    for i, letter in enumerate(inscription):
        glyph(piece, letter, x, low + height * .5 + ((len(inscription) - 1) / 2 - i) * step,
              radius * 1.26, step, surface, "16100d", crease=x, bold=1.13)


def noren_curtain(piece, *, at=(0, 0, 0), width=1.8, drop=.8, leaves=4, color="26335c", trim="d8ceb4", crest=True,
                  inscription="", folded=False):
    """Split cloth hung from a rod: `leaves` panels with a gap between each and a ragged hem."""
    x, y, z = at
    piece.beam((x - width / 2 - .05, y, z), (x + width / 2 + .05, y, z), .035, "3a2c20")
    leaf = width / leaves
    for i in range(leaves):
        cx = x - width / 2 + leaf * (i + .5)
        hem = drop * (1 - .05 * ((i * 7) % 3))
        w = leaf * .9
        if inscription or folded:
            for start, end, shade in ((-.5, 0, color), (0, .5, trim)):
                _two_sided(piece, [(cx + w * start, y + abs(start) * .036, z - hem),
                                   (cx + w * end, y + abs(end) * .036, z - hem),
                                   (cx + w * end, y + abs(end) * .036, z - .03),
                                   (cx + w * start, y + abs(start) * .036, z - .03)], shade)
            if inscription:
                glyph(piece, inscription[i], cx, z - drop * .48, w * .78, drop * .72,
                      lambda _x, _z: y - .003, "fff0d4")
        else:
            _two_sided(piece, [(cx - w / 2, y, z - hem), (cx + w / 2, y, z - hem), (cx + w / 2, y, z - .03), (cx - w / 2, y, z - .03)], color)
            panel(piece, cx, y - .002, z - hem + .03, w, .05, -1, trim)  # hem stitch
        piece.box((cx, y, z - .03), (.03, .03, .05), "3a2c20")  # loop tab
    if crest and not inscription:
        panel(piece, x - leaf / 2 * (leaves % 2 == 0), y - .003, z - drop * .5, leaf * .5, drop * .28, -1, trim)


def ramen_noren(piece, *, width):
    """Four red fabric leaves, wrapped over a bamboo rail, with cream brush lettering."""
    half, drop = width / 2, .51
    rod = [(.025 * cos(i * pi / 3), .025 * sin(i * pi / 3)) for i in range(6)]
    piece.extrude(rod, -half - .073, half + .073, "b38550", axis="x")
    leaf = width / 4
    fold = leaf * .47
    for i, letter in enumerate("ラーメン"):
        center = -half + leaf * (i + .5)
        hem = drop - (.008, .003, .012, .006)[i]

        def surface(x, _z):
            return .021 * abs(x - center) / fold - .004

        for start, end, shade in ((center - fold, center, "95221c"), (center, center + fold, "8c201b")):
            front = [(start, surface(start, 0), -hem),
                     (end, surface(end, 0), -hem + (.008 if i % 2 else 0)),
                     (end, surface(end, 0), -.041),
                     (start, surface(start, 0), -.041)]
            back = [(x, y + .008, z) for x, y, z in front]
            piece.add(front + back, [(0, 1, 2, 3), (7, 6, 5, 4)], shade)
            # The lower edge catches a little less light than the join under the rod.
            tones = (shade, "a22b22", "ad2f25", shade)
            piece.surfaces[-2] = (0, tuple((*srgb(tone), 1) for tone in tones))
        # The folded tab goes over the rail and meets the front of the cloth.
        tab = [(-.006, -.052), (-.034, .008), (-.019, .027), (.024, .024), (.008, -.052)]
        for (y0, z0), (y1, z1) in zip(tab, tab[1:]):
            piece.add([(center - .026, y0, z0), (center + .026, y0, z0),
                       (center + .026, y1, z1), (center - .026, y1, z1)],
                      [(0, 1, 2, 3)], "81271f")
        glyph(piece, letter, center, -.27, leaf * .79, .46,
              lambda x, z: surface(x, z) - .003, "ffe7b6", crease=center, bold=2.18)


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


def potted_plant(piece, *, at=(0, 0, 0), pot=.26, pot_height=.42, crown=.55, tall=False,
                 leaf="4f6948", clay="a8a088", compact=False):
    """Glazed pot with a clipped shrub (tall: a thin trunk and two tufts, the reference's courtyard tree)."""
    x, y, z = at
    piece.cylinder(x, y, z, pot * .75, pot_height, clay, top=pot, sides=8)
    if compact:
        piece.tier(z + pot_height, (crown, crown * .9), crown * .88, crown * .22, leaf,
                   top_size=(crown * .36, crown * .32), at=(x, y))
        return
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
