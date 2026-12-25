"""Metre-scale Tokyo roadside pieces using the street kit palette."""

from math import cos, pi, sin

from mathutils import Vector

from kit_pieces import panel


def street_planter(piece):
    piece.tier(0, (3.8, 1.02), .47, .09, "8c8881", top_size=(3.98, 1.14))
    piece.box((0, 0, .49), (3.89, 1.04, .045), "41483c")
    for x, size, color in ((-1.38, .55, "4f6948"), (-.54, .7, "304738"),
                           (.34, .58, "536951"), (1.28, .78, "3d6346")):
        piece.tier(.48, (size, .82), size * .53, .24, color, top_size=(size * .55, .51), at=(x, 0))


def work_site_fence(piece):
    # Corrugated zinc sheeting on the road face (-X), posts on base plates behind it, a see-through top rail
    # and reflectors: sheet, trim and post as separate depth layers.
    ridges = 12
    sheet = [(.03, .16), (.03, 1.22)] + [(-.055 if i % 2 == 0 else -.03, 1.22 - i * 1.06 / (2 * ridges))
                                         for i in range(2 * ridges + 1)]
    piece.extrude(sheet, -6.83, 6.83, "878d87", caps=False)
    for y in (-6.82, -3.4, 0, 3.4, 6.82):
        piece.box((.12, y, .015), (.34, .3, .03), "3f4749")
        piece.box((.12, y, .9), (.16, .18, 1.74), "454e50")
    piece.box((.12, 0, 1.7), (.1, 13.78, .075), "5b6567")
    for height in (.19, 1.23):
        piece.box((-.075, 0, height), (.04, 13.78, .06), "5b6567")
    for y in (-4.9, 0, 4.9):
        panel(piece, y, -.072, .76, 1.34, .21, -1, "bc744c", along_y=True)
        panel(piece, y, -.073, .76, .84, .12, -1, "f2d392", along_y=True)


def work_site_props(piece):
    # Site gate kit on the platform: stacked prefab office, flood-lamp mast, cones and a tarp-covered stack.
    # The road face is -X; +Y follows the road.
    for z in (1.29, 3.87):
        piece.box((0, 0, z), (2.4, 5.4, 2.55), "c3c1b6")
    piece.box((0, 0, 5.2), (2.52, 5.52, .12), "3c4448")
    for y in (-1.6, 0, 1.6):
        panel(piece, y, -1.21, 4.05, 1.1, .95, -1, "e9c58c", 2, along_y=True)
        panel(piece, y, -1.21, 1.5, 1.1, .95, -1, "39434a", along_y=True)
    panel(piece, 0, -1.215, 2.79, 5.3, .07, -1, "5b6567", along_y=True)
    # Stair slab: a thin closed box (one quad with its reversed twin made the mesh invalid).
    slope = Vector((0, -2, 2.55))
    piece.box((-.825, 3.75, 1.3), (.85, .06, slope.length), "6e7472", rotation=slope.to_track_quat("Z", "Y"))
    piece.beam((-1.28, 4.75, 1), (-1.28, 2.75, 3.55), .05, "a9b0ad")
    piece.box((-.6, -4.2, .15), (.9, .9, .3), "d29135")
    piece.cylinder(-.6, -4.2, .3, .08, 6.7, "5f6868", top=.06, sides=6)
    piece.box((-.72, -4.2, 7.1), (.28, 1.4, .46), "30373a")
    panel(piece, -4.2, -.87, 7.1, 1.24, .32, -1, "fff0c8", 2, along_y=True)
    for y in (-2.4, -.4, 1.6):
        piece.cylinder(-2.1, y, 0, .17, .7, "d9642c", top=.035, sides=6)
        piece.cylinder(-2.1, y, .34, .112, .13, "e6e2d6", top=.094, sides=6)
    piece.box((1.85, -1.1, .36), (1.1, 1.2, .72), "8a6f4c")
    piece.tier(0, (1.2, 1.4), 1.05, .14, "3d6a86", top_size=(1.0, 1.2), at=(1.85, 1.05))


def station_bicycle_rack(piece):
    piece.box((0, .13, .055), (3.86, .82, .11), "686e6b")
    for x in (-1.28, 0, 1.28):
        piece.beam((x, -.58, .10), (x, -.58, .66), .065, "899b9b")
        piece.beam((x, -.58, .66), (x, .08, .66), .065, "899b9b")
        piece.beam((x, .08, .66), (x, .08, .10), .065, "899b9b")
    for x, color in ((-.92, "7b5542"), (.86, "3d5962")):
        for y in (-.58, .64):
            wheel = [(x + side, y + radius * cos(i * pi / 5), .36 + radius * sin(i * pi / 5))
                     for side in (-.028, .028) for radius in (.35, .274) for i in range(10)]
            faces = []
            for i in range(10):
                following = (i + 1) % 10
                faces.extend(((i + 10, following + 10, following, i),
                              (i + 20, following + 20, following + 30, i + 30),
                              (i, following, following + 20, i + 20),
                              (i + 30, following + 30, following + 10, i + 10)))
            piece.add(wheel, faces, "2a3035")
        for a, b in [((-.58, .36), (-.3, .71)), ((-.3, .71), (.2, .78)),
                     ((.2, .78), (.64, .36)), ((.64, .36), (-.04, .39)),
                     ((-.04, .39), (-.58, .36)), ((-.04, .39), (-.3, .71))]:
            piece.beam((x, *a), (x, *b), .043, color)
        piece.box((x, -.36, .76), (.20, .18, .065), "353939")
        piece.box((x, .27, .87), (.39, .065, .062), "676d6c")


def station_bicycle_shed(piece):
    """High shelter over one station_bicycle_rack, same origin and yaw (station-underpass.webp). Kit +y is away from the
    road: the post row stands behind the rack and everything else is above 2.6 m, so the two share no clearance band."""
    for x in (-1.5, 1.5):
        piece.beam((x, 1.05, 0), (x, 1.05, 2.77), .09, "5d6672", caps=False)
        piece.beam((x, 1.1, 2.7), (x, -1.0, 2.9), .08, "5d6672")
    piece.extrude([(1.25, 2.74), (-1.1, 2.96), (-1.1, 3.0), (1.25, 2.78)], -2.0, 2.0, "3f4a55", axis="x")
    piece.add([(-1.3, -.2, 2.83), (-1.3, 0, 2.83), (1.3, 0, 2.83), (1.3, -.2, 2.83)], [(0, 1, 2, 3)], "ffb664", 2)


def crossing_signal(piece):
    piece.cylinder(0, 0, 0, .19, 6.48, "636a69", top=.13, sides=6)
    piece.box((1.3, 0, 6.25), (2.6, .17, .15), "454c4a")
    piece.tier(5.93, (1.05, .34), .41, .08, "30373a", at=(2.28, 0))
    for i, color in enumerate(("b86e49", "685c41", "49685d")):
        x = 1.99 + i * .285
        # Clipped lenses and a dark upper visor keep the three lights readable at driving speed.
        outline = [(-.09, -.04), (-.04, -.09), (.04, -.09), (.09, -.04),
                   (.09, .04), (.04, .09), (-.04, .09), (-.09, .04)]
        piece.add([(x + a, -.175, 6.13 + b) for a, b in outline],
                  [tuple(range(8))], color, 3 if i == 0 else 0)
        panel(piece, x, -.177, 6.244, .224, .041, -1, "171e21")


def sidewalk_guard(piece, *, length=5.5, base=0, bolts=False):
    # Round posts on bolted base plates; round rails held off the posts by brackets on the road side (-X).
    half = length / 2
    rail = [(.03 * cos(2 * pi * i / 6), .03 * sin(2 * pi * i / 6)) for i in range(6)]
    for y in (-half + .05, half - .05):
        piece.box((0, y, base + .012), (.2, .2, .024), "5c6463")
        piece.cylinder(0, y, base + .024, .045, .976, "7f8786", sides=8)
        for z in (.57, .94):
            piece.box((-.04, y, base + z), (.06, .05, .05), "5c6463")
        if bolts:
            for dx in (-.065, .065):
                for dy in (-.065, .065):
                    piece.cylinder(dx, y + dy, base + .024, .017, .018, "b1b6b4", sides=6)
    for z, color in ((.57, "697675"), (.94, "a1aaa6")):
        piece.extrude([(-.07 + a, base + z + b) for a, b in rail], -half, half, color)
    if not bolts:
        for y in (-half + .27, half - .27):
            panel(piece, y, -.101, base + .94, .19, .05, -1, "d7ac64", along_y=True)
            panel(piece, y, -.039, base + .94, .19, .05, 1, "d7ac64", along_y=True)


def rail_bed(piece):
    piece.tier(0, (46.9, 7), 7.92, .36, "495560")
    piece.tier(7.92, (47, 7.2), .24, .24, "75818a")
    piece.tier(8.16, (46.7, 6.65), .62, .28, "566571")
    for side in (-1, 1):
        for x in (-17.45, -5.8, 5.8, 17.45):
            # Sloped haunches frame each recessed retaining-wall bay.
            face = [(x - 5.37, .25), (x + 5.37, .25), (x + 5.37, 5.7),
                    (x + 3.96, 7.4), (x - 3.96, 7.4), (x - 5.37, 5.7)]
            order = tuple(range(6))
            piece.add([(a, side * 3.51, b) for a, b in face],
                      [order if side < 0 else order[::-1]], "394650")
        # Pilasters between the bays and drain pipes in front: bay, pipe and pilaster read as three depths.
        for x in (-23.1, -11.62, 0, 11.62, 23.1):
            piece.box((x, side * 3.6, 3.9), (.7, .24, 7.8), "4a5761")
        for x in (-6.4, 17.0):
            piece.cylinder(x * side, side * 3.63, 0, .07, 7.9, "2f3a42", sides=6)


def street_tree(piece):
    piece.cylinder(0, 0, 0, .22, 3.35, "5a4b3d", top=.12, sides=6)
    piece.beam((0, 0, 2.1), (1.1, .13, 3.28), .19, "5a4b3d")
    for at, width, foliage in [((-.74, -.28), 2.5, "435d43"),
                              ((.82, .21), 2.4, "354f3e"),
                              ((.05, .17), 3.1, "506847")]:
        z = 3.0 if width < 3 else 3.76
        # Off-centre crowns and a jagged skirt give each planted tree a pruned silhouette.
        cx, cy = at
        rim = [(1, 0), (.70, .66), (.16, 1), (-.58, .81),
               (-1, .13), (-.68, -.69), (-.12, -1), (.77, -.63)]
        vertices = [(cx - .08, cy, z)]
        vertices.extend((cx + a * width / 2, cy + b * width * .425, z + .56 + (i % 3) * .09)
                        for i, (a, b) in enumerate(rim))
        lower = [(0, (i + 1) % 8 + 1, i + 1) for i in range(8)]
        upper = [(i, (i + 1) % 8, 8) for i in range(8)]
        piece.add(vertices, lower, "354d3b")
        piece.add(vertices[1:] + [(cx + .21, cy - .10, z + 1.48)], upper, foliage)


def vending(piece):
    piece.tier(0, (1.36, .93), 2.02, .075, "bcbcb0")
    piece.box((0, -.478, 1.31), (1.16, .065, 1.18), "343c45")
    panel(piece, 0, -.52, 1.83, 1.1, .16, -1, "d16d54")
    for level, row in enumerate(("e6b26e", "81ac9b", "e5cbae")):
        z = 1.56 - level * .25
        for column, color in enumerate((row, "a26c53", "689b99", row, "d5c7a0")):
            panel(piece, -.44 + column * .15, -.515, z, .102, .15, -1, color)
        panel(piece, -.135, -.517, z - .1, .76, .035, -1, "ddd0ac", 2)
    panel(piece, .41, -.517, 1.19, .15, .33, -1, "606a70")
    panel(piece, .41, -.52, 1.24, .09, .07, -1, "a5beab")
    piece.box((-.06, -.488, .43), (.68, .075, .23), "2d353d")


def viaduct(piece):
    for x in (-9, 0, 9):
        piece.cylinder(x, 0, 0, .9, 15.6, "6b7880", sides=6)
        piece.tier(14.6, (1.7, 1.7), 1.4, .25, "889297", top_size=(2.8, 2.8), at=(x, 0))
    piece.tier(14.95, (26, 6.95), 2.05, .28, "536673")
    for y in (-3.42, 3.42):
        piece.box((0, y, 16.65), (25.3, .16, .24), "91a19e")
        side = -1 if y < 0 else 1
        for x in (-8.55, 0, 8.55):
            panel(piece, x, side * 3.485, 15.76, 8.10, .79, side, "334652")
        # Ribs between the recessed panels and at the ends of the girder face.
        for x in (-12.75, -4.275, 4.275, 12.75):
            piece.box((x, side * 3.53, 15.9), (.34, .14, 1.9), "889297")


def _slab(piece, outline, height, color):
    """A thin raised plate over the road: convex outline (x, y), top face and sides; the ground face is culled."""
    if sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1])) < 0:
        outline = outline[::-1]
    n = len(outline)
    vertices = [(x, y, 0) for x, y in outline] + [(x, y, height) for x, y in outline]
    faces = [tuple(range(n)[::-1]), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    piece.add(vertices, faces, color, convex=True)


def road_arrow(piece):
    """Straight-or-left lane arrow before a fork (+y = direction of travel, -x = the left branch), 3 cm proud."""
    paint, h = "e3e1d6", .03
    _slab(piece, [(-.15, -3.0), (.15, -3.0), (.15, 1.1), (-.15, 1.1)], h, paint)
    _slab(piece, [(-.6, 1.1), (.6, 1.1), (0, 2.7)], h, paint)
    ux, uy = -.57, .82
    px, py = uy, -ux
    base, end = (0, -.6), (-1.3, 1.27)
    _slab(piece, [(base[0] + px * .15, base[1] + py * .15), (end[0] + px * .15, end[1] + py * .15),
                  (end[0] - px * .15, end[1] - py * .15), (base[0] - px * .15, base[1] - py * .15)], h, paint)
    _slab(piece, [(end[0] + px * .55, end[1] + py * .55), (end[0] + ux * 1.4, end[1] + uy * 1.4),
                  (end[0] - px * .55, end[1] - py * .55)], h, paint)
