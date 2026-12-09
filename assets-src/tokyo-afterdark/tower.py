"""Tokyo Afterdark's tower (asset-brief.md "Tower"): lattice legs and body, both decks, the antenna and its night light.

Knobs: `far` builds the street-silhouette LOD (fewer lattice tiers, three-chord legs, no fixtures).
The floodlight is baked into the corner colours of the "Tower wash" faces; the game draws them unlit.
"""

from math import exp

from mathutils import Vector

from kit_geometry import srgb
from kit_pieces import DARK, METAL, RED, STONE, WARM, panel

# Heights are real metres above the plaza; the 333 m tower fills the 163 kit metres between the plaza top
# and the tip, so the piece's bounds hold.
SCALE = 163 / 333
ORANGE, WHITE = "ea6946", "e3d5c0"
WASH = 4
# Lamp banks (metres up, strength): plinth floods at the feet, the belt over the arches, each paint band's foot
# and both deck roofs. Every section glows from below and fades to the next bank, as in night photographs.
BANKS = ((0, 1), (40, .55), (93, .7), (131, .95), (160, .7), (199, .6), (232, .9))
REACH = 40  # metres above a bank at which its light has halved
# Paint under the sodium floods, far from a bank and right over one.
LIT = {ORANGE: ("b4330e", "ff9440"), WHITE: ("a48a6c", "fff2da")}
KEY = Vector((-.6, -.8, 0))  # the lit side, so the four faces of a member differ


def glow(h, centre):
    """Share of the floodlight on a corner `h` metres up, of a face centred at `centre`. The lamps point up: a
    member that only reaches a bank with its top takes none of that bank, or the joint would light it all the way down."""
    return max(power / (1 + (max(h - at, 0) / REACH) ** 2) for at, power in BANKS if at <= centre + .5)


def floodlight(piece, first):
    """Give every wash face from `first` on its lit colour per corner: up-lit undersides brightest."""
    ramps = {srgb(paint): (srgb(dim), srgb(hot)) for paint, (dim, hot) in LIT.items()}
    for index in range(first, len(piece.faces)):
        light, rgba = piece.surfaces[index]
        if light != WASH:
            continue
        points = [Vector(piece.vertices[i]) for i in piece.faces[index]]
        normal = (points[1] - points[0]).cross(points[2] - points[0]).normalized()
        facing = .74 - .26 * normal.z + .1 * normal.dot(KEY)
        dim, hot = ramps[rgba[:3]]
        corners = []
        centre = (sum(point.z for point in points) / len(points) - 4) / SCALE
        for point in points:
            level = glow((point.z - 4) / SCALE, centre)
            corners.append((*(min(1, (low + (high - low) * level) * facing) for low, high in zip(dim, hot)), 1))
        piece.surfaces[index] = (light, tuple(corners))


def tower(piece, far=False):
    first = len(piece.faces)
    piece.tier(0, (76, 76), 2.8, 5, DARK)
    piece.tier(2.8, (72, 72), 1.2, 5, STONE)
    for offset in range(7):
        near = -(36 + .7 * offset)
        piece.box((0, near, .4 + offset * .31), (26, 1.4, .8), STONE)
        if not far and offset % 2 == 0:
            piece.box((0, near - .7, .52 + offset * .31), (23, .08, .12), WARM, 2)
    normals = [(0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0)]

    def up(h):
        return 4 + h * SCALE

    def half(h):
        # 88 m between leg centres at the ground, closing on the concave curve of the photographs.
        return 44 * exp(-h / 98.5) * SCALE

    def leg_box(h):
        return (20 - h * .15) * SCALE

    def at(face, along, h):
        r, z = half(h), up(h)
        return [(along, -r, z), (r, along, z), (-along, r, z), (-r, -along, z)][face]

    def steel(h):
        return WHITE if 93 <= h < 120 or 160 <= h < 199 else ORANGE

    def leg(sx, sy, h):
        # Chords of one leg: the tower's corner, one on each outer face, and the corner facing the court.
        r, inner, z = half(h), half(h) - leg_box(h), up(h)
        return (sx * r, sy * r, z), (sx * inner, sy * r, z), (sx * r, sy * inner, z), (sx * inner, sy * inner, z)

    # Four box-truss legs stand apart below 40 m, joined by the arched portals.
    levels = [0, 40] if far else [0, 13, 27, 40]
    for sx in (-1, 1):
        for sy in (-1, 1):
            # (chord, chord, outward normal): two faces of the tower, then the two that face the court.
            sides = ((0, 1, (0, sy, 0)), (0, 2, (sx, 0, 0)), (1, 3, (-sx, 0, 0)), (2, 3, (0, -sy, 0)))
            for h0, h1 in zip(levels, levels[1:]):
                low, high = leg(sx, sy, h0), leg(sx, sy, h1)
                for chord, width in enumerate((1.5, .95, .95) if far else (1.5, .95, .95, .8)):
                    piece.beam(low[chord], high[chord], width, ORANGE, WASH, caps=False)
                for a, b, normal in sides[:2] if far else sides:
                    court = normal in (sides[2][2], sides[3][2])
                    piece.strap(low[a], high[b], .5, normal, ORANGE, WASH)
                    piece.strap(high[a], high[b], .6, normal, ORANGE, WASH)
                    if not (far or court):
                        piece.strap(low[b], high[a], .5, normal, ORANGE, WASH)
            if not far:
                # Floodlight bank on the plinth inside each outer face, and lamps where the paint bands meet.
                r = half(0)
                piece.box((sx * (r - 4.9), sy * (r - .9), 5.5), (4.6, .7, .6), WARM, 2)
                piece.box((sx * (r - .9), sy * (r - 4.9), 5.5), (.7, 4.6, .6), WARM, 2)
                for h in (40, 93, 160, 199):
                    corner = half(h) + .8
                    piece.box((sx * corner, sy * corner, up(h)), (.8, .8, .6), WARM, 2)
    arch = [(-1, 6), (-.6, 30), (0, 38), (.6, 30), (1, 6)] if far else \
        [(-1, 6), (-.93, 17), (-.76, 27), (-.44, 35), (0, 38), (.44, 35), (.76, 27), (.93, 17), (1, 6)]
    for face in range(4):
        nodes = [(a * (half(h) - leg_box(h)), h) for a, h in arch]
        for (a, ha), (b, hb) in zip(nodes, nodes[1:]):
            piece.beam(at(face, a, ha), at(face, b, hb), 1.05, ORANGE, WASH, caps=False)
        if not far:
            # Spandrel posts carry the belt girder at 40 m on the arch.
            for along, h in nodes[2:-2]:
                piece.strap(at(face, along, h), at(face, along, 40), .45, normals[face], ORANGE, WASH)
    zones = ([40, 93, 120], [131, 160, 199, 223.5], [232, 252.65]) if far else (
        [40, 53, 66, 80, 93, 102, 111, 120], [131, 141, 150.5, 160, 170, 180, 189.5, 199, 211, 223.5],
        [232, 242, 252.65])
    for zone, heights in enumerate(zones):
        # Below the Main Deck each face is two braced bays about a centre post, as on the real tower's body.
        bays = (-1, 0, 1) if zone == 0 and not far else (-1, 1)
        brace = .32 if len(bays) == 3 else .4
        for h0, h1 in zip(heights, heights[1:]):
            color, r0, r1, width = steel(h0), half(h0), half(h1), 1.9 - h0 * .0044
            for face in range(4):
                piece.beam(at(face, -r0, h0), at(face, -r1, h1), width, color, WASH, caps=False)
                piece.strap(at(face, -r0, h0), at(face, r0, h0), width * .62, normals[face], color, WASH)
                for a, b in zip(bays, bays[1:]):
                    piece.strap(at(face, a * r0, h0), at(face, b * r1, h1), width * brace, normals[face], color, WASH)
                    piece.strap(at(face, b * r0, h0), at(face, a * r1, h1), width * brace, normals[face], color, WASH)
                if len(bays) == 3:
                    piece.strap(at(face, 0, h0), at(face, 0, h1), width * brace, normals[face], color, WASH)
    # FootTown fills the ground between the legs; the lit lift core climbs from it to the Main Deck.
    piece.box((0, 0, 8.9), (23, 23, 9.8), "8f9499")
    piece.box((0, 0, 38.2), (4.6, 4.6, 49), "5a6370", caps=False)
    for side in (-1, 1):
        for along_y in (False, True):
            for z in ((9,) if far else (6.2, 9, 11.8)):
                panel(piece, 0, side * 11.56, z, 19.5, .8, side, WARM, 2, along_y=along_y)
            if not far:
                panel(piece, 0, side * 2.34, 38.2, 1.3, 49, side, WHITE, WASH, along_y=along_y)
    if not far:
        piece.tier(13.8, (24, 24), .5, .6, METAL)
        piece.tier(14.3, (13, 13), 2.2, .6, "7c8288", at=(-2, 2))
        piece.box((5.5, -4, 14.9), (7, 6, 1.2), METAL)
        for x in (-1, 1):
            for y in (-1, 1):
                piece.box((x * 16.6, y * 16.6, 4.6), (11.2, 11.2, 1.2), STONE)
                # Aviation lamps mark the Main Deck roof corners and the legs below it.
                piece.box((x * 8.6, y * 8.6, up(131) + .9), (.9, .9, .7), RED, 3)
                piece.box((x * (half(76) + .9), y * (half(76) + .9), up(76)), (1, 1, .8), RED, 3)
    # Main Deck (two floors) and Top Deck: floodlit white bodies with lit glazing, as on the real decks.
    for low, high, width, floors, bays in ((120, 131, 17.6, 2, 7), (223.5, 232, 7.2, 1, 3)):
        base, tall = up(low), up(high) - up(low)
        piece.tier(base - 1, (width - 3, width - 3), 1, 1.2, ORANGE, top_size=(width, width), light=WASH)
        piece.tier(base, (width, width), tall, 1.2, WHITE, light=WASH)
        piece.tier(base + tall, (width + .5, width + .5), .45, 1.2, METAL)
        if not far:
            piece.tier(base + tall + .45, (width * .45, width * .45), .9, .6, WHITE, light=WASH)
        glazed = width - 3
        for side in (-1, 1):
            for along_y in (False, True):
                for floor in range(floors):
                    z = base + tall * (floor + .55) / floors
                    for bay in ([0] if far else range(bays)):
                        centre = 0 if far else (bay - (bays - 1) / 2) * glazed / bays
                        panel(piece, centre, side * (width / 2 + .05), z, glazed if far else glazed / bays - .3,
                              tall / floors * .5, side, WARM, 2, along_y=along_y)
    # White ring platforms in the crown, then the drum and the banded antenna mast with its work platforms.
    for h, radius in (((242, 2.7),) if far else ((237, 2.9), (246, 2.6))):
        piece.cylinder(0, 0, up(h), radius, .7, WHITE, light=WASH)
    piece.cylinder(0, 0, up(252.65), 3.1, 5.4, WHITE, top=2.9, light=WASH)
    for i, radius in enumerate((1.25, 1.05, .85, .65, .45)):
        z = 133.07 + i * 6.586
        piece.cylinder(0, 0, z, radius, 6.586, WHITE if i % 2 else ORANGE, top=radius - .15, sides=6, light=WASH)
        if i and not far:
            piece.cylinder(0, 0, z - .2, radius + .7, .4, WHITE, sides=6, light=WASH)
    piece.cylinder(0, 0, 166, .28, 1, RED, light=3)
    floodlight(piece, first)
