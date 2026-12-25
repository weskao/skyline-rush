"""The 4880-5300 m rail viaduct: drivable deck span, its High trim, the end portal and the commuter car.

Kit frame: x across the road, y along it (+y = forward), z up; the layout scales z by TOKYO_RAIL.heightScale.
Within |x| <= 12.5 the deck's top stays at 8.40-8.55 (drivable-structures.md): slabs at 8.44, rail heads at 8.55.
"""

from kit_pieces import DARK, GLASS, METAL, RED, STONE, WARM, YELLOW, panel

CONCRETE, PALE = "969b9e", "8a9096"
GIRDER, MAST = "41594f", "4f5a66"  # painted steel girder green and galvanised mast grey (rail-overpass-reference.webp)
DECK_TOP, SLAB_TOP, RAIL_TOP = 8.40, 8.44, 8.55
TRACKS = (-3, 3)
GAUGE = 1.49
# Flat-bottom rail: foot, web, head (x offset, z above the slab).
RAIL = [(-.065, 0), (.065, 0), (.065, .015), (.014, .03), (.014, .075), (.035, .08), (.035, .11),
        (-.035, .11), (-.035, .08), (-.014, .075), (-.014, .03), (-.065, .015)]


def rail_span(piece):
    # Preserve the 28 m repeat, shoulder setback and tunnel soffit.
    for side in (-1, 1):
        x = side * 15.3
        piece.tier(0, (4.7, 5.3), .8, .55, DARK, at=(x, 0))
        piece.tier(.8, (3.4, 4.1), 5.42, .4, STONE, top_size=(2.9, 3.5), at=(x, 0))
        piece.tier(6.22, (2.9, 3.5), .7, .55, CONCRETE, top_size=(4.5, 6.1), at=(x, 0))
        for end in (-1, 1):
            panel(piece, x, end * 2.05, 1.37, 2.8, .75, end, DARK)
            for stripe in (-1, 0, 1):
                a = x + stripe * .86
                y = end * 2.07
                points = [(a - .33, y, 1.05), (a, y, 1.05), (a + .33, y, 1.69), (a, y, 1.69)]
                piece.add(points, [(0, 1, 2, 3) if end < 0 else (3, 2, 1, 0)], YELLOW)
        piece.box((side * 13.9, 0, 6.64), (.8, 27.96, .45), METAL)
        for y in (-7, 7):
            piece.box((side * 10.7, y, 6.59), (.76, 4.9, .42), METAL)
            piece.box((side * 10.7, y, 6.35), (.51, 4.65, .13), WARM, 2)
        # Wall lamps on the pier faces; their amber shares this piece's lamp batch (the High trim stays one batch).
        for y in (-1.3, 1.3):
            piece.box((side * 13.68, y, 3.2), (.14, .7, .34), METAL)
            piece.box((side * 13.6, y, 3.2), (.04, .56, .2), WARM, 2)
        for offset in (3, 8):
            x_beam = side * offset
            piece.box((x_beam, 0, 6.73), (.18, 28, .40), DARK)
            piece.box((x_beam, 0, 6.51), (.62, 28, .12), METAL)
        # Deck edge, outside the running lanes: cornice band, cable trough lid, walkway, parapet with coping.
        piece.box((side * 17.56, 0, 7.96), (.22, 28.02, .2), PALE)
        piece.box((side * 13.55, 0, 8.46), (.8, 28, .12), METAL)
        piece.box((side * 15.5, 0, 8.43), (2.9, 28, .06), "5d6672")
        piece.box((side * 17.2, 0, 8.9), (.36, 27.9, 1.0), CONCRETE)
        piece.box((side * 17.2, 0, 9.45), (.56, 28.02, .1), PALE)
        for y in (-9.33, 0, 9.33):
            piece.box((side * 17.45, y, 8.73), (.14, .4, 1.34), PALE)
    piece.tier(6.92, (34.1, 28.02), .96, .38, "697786", top_size=(34.65, 28.02))
    piece.tier(7.88, (34.65, 28.02), DECK_TOP - 7.88, .38, CONCRETE, top_size=(35.0, 28.02))
    for y in (-9.33, 0, 9.33):
        piece.box((0, y, 6.76), (29, .55, .52), METAL)
    # Slab track per running line, I-profile rails on top; nothing over 8.55 inside the lanes.
    for track in TRACKS:
        for y in (-7, 7):
            piece.box((track, y, (DECK_TOP + SLAB_TOP) / 2), (2.6, 13.8, SLAB_TOP - DECK_TOP), DARK)
        for rail in (-GAUGE / 2, GAUGE / 2):
            piece.extrude([(track + rail + a, SLAB_TOP + b) for a, b in RAIL], -14.005, 14.005, METAL, caps=False)


def rail_span_detail(piece):
    """High trim in the rail_span frame, one batch: drain pipes, cable trays, soffit ribs and bearings."""
    for side in (-1, 1):
        piece.cylinder(side * 13.42, 1.4, 0, .08, 6.2, "4f5a66", sides=6)
        tray = [(-.16, 0), (.16, 0), (.16, .14), (.13, .14), (.13, .03), (-.13, .03), (-.13, .14), (-.16, .14)]
        piece.extrude([(side * 13.3 + a, 6.5 - .3 + b) for a, b in tray], -14, 14, METAL, caps=False)
        piece.box((side * 13.3, 0, 6.26), (.22, 28, .05), DARK)
        piece.box((side * 15.3, 0, 6.21), (3.5, 4.55, .25), METAL)
    for y in (-4.67, 4.67):
        piece.box((0, y, 6.79), (25, .3, .25), DARK)
    piece.box((0, 13.95, DECK_TOP + .005), (24, .1, .01), METAL)
    # rail-overpass-reference.webp: a painted steel plate girder on each deck edge and overhead-line masts on the parapet.
    # All of it stays inside rail_span's own plan (|x| <= 17.67) and outside the running lanes (|x| > 12.5).
    for side in (-1, 1):
        girder = [(17.36, 6.72), (17.62, 6.72), (17.62, 6.82), (17.43, 6.82), (17.43, 7.86), (17.36, 7.86)]
        piece.extrude([(side * a, b) for a, b in girder], -14, 14, GIRDER, caps=False)
        for y in (-7, 0, 7):  # web stiffeners: outer face and both cheeks, the web hides the fourth
            a, b = side * 17.43, side * 17.6
            rib = [(a, y - .04, 6.82), (b, y - .04, 6.82), (b, y + .04, 6.82), (a, y + .04, 6.82),
                   (a, y - .04, 7.86), (b, y - .04, 7.86), (b, y + .04, 7.86), (a, y + .04, 7.86)]
            faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]
            piece.add(rib, faces if side > 0 else [face[::-1] for face in faces], GIRDER)
        piece.box((side * 17.25, 0, 13.25), (.2, .2, 7.5), MAST, caps=False)
        piece.box((side * 17.25, 0, 17.005), (.2, .2, .01), MAST)
        piece.beam((side * 17.25, 0, 16.3), (side * 14.2, 0, 16.3), .12, MAST)


def rail_span_lights(piece):
    """High underpass downlights in the rail_span frame, one amber batch (station-underpass.webp): flat panels under the
    soffit between the girders, above the girder flanges (6.45), so the ceiling a car meets is unchanged."""
    for x in (-5.5, 0, 5.5):
        for y in (-7, 7):
            piece.add([(x - 1.1, y - .35, 6.84), (x - 1.1, y + .35, 6.84), (x + 1.1, y + .35, 6.84), (x + 1.1, y - .35, 6.84)],
                      [(0, 1, 2, 3)], WARM, 2)


def rail_span_portal(piece):
    """The closed end face at 4880 and 5300: fascia between soffit and deck top, lip, coping, ribs and newels.
    Placed at the end span's station; the face stands at kit y -14 (outward is -y)."""
    face = -14.01
    piece.box((0, face - .25, 7.35), (35.0, .5, 2.1), CONCRETE)
    piece.box((0, face - .6, 6.42), (35.0, .2, .24), PALE)
    piece.box((0, face - .6, 8.32), (35.4, .2, .16), PALE)
    for x in (-14.5, -9.5, -4.5, 4.5, 9.5, 14.5):
        piece.box((x, face - .58, 7.37), (.36, .16, 1.66), PALE)
    for side in (-1, 1):
        piece.box((side * 17.2, face - .3, 9.0), (.6, .6, 1.2), CONCRETE)
        for stripe in range(5):
            a = side * (11.5 + stripe * 1.1)
            points = [(a - .3, face - .701, 6.30), (a + .3, face - .701, 6.30), (a + .6, face - .701, 6.54), (a, face - .701, 6.54)]
            piece.add(points, [(0, 1, 2, 3)], YELLOW)


def flush(piece, plane, side, us, vs, paint):
    """Tile the end plane y = plane with a full grid of flush quads (shared corners, no T-junction), each painted by
    paint(u, v) -> (colour, light) or None for no face."""
    for u0, u1 in zip(us, us[1:]):
        for v0, v1 in zip(vs, vs[1:]):
            surface = paint((u0 + u1) / 2, (v0 + v1) / 2)
            if surface:
                panel(piece, (u0 + u1) / 2, plane, (v0 + v1) / 2, u1 - u0, v1 - v0, side, *surface)


def frame(piece, plane, side, outer, inner, color, light=0):
    """A flush side-skin rectangle (y0, z0, y1, z1) at x = plane around an `inner` hole, as four trapezoids on shared
    corners (no T-junction); inner None fills it. The next rectangle in fills the hole on the same corners."""
    y0, z0, y1, z1 = outer
    ring = [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
    faces = [(0, 1, 2, 3)]
    if inner:
        i0, j0, i1, j1 = inner
        ring += [(i0, j0), (i1, j0), (i1, j1), (i0, j1)]
        faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    # Counter-clockwise in (y, z) faces +x.
    piece.add([(plane, y, z) for y, z in ring], faces if side > 0 else [f[::-1] for f in faces], color, light)


def train(piece, *, high=False):
    """One car, 3.85 x 23.47 x 3.56 m, wheels on the rail head at z 0. Head end (+y, the direction of travel): white-amber
    headlights and a lit destination band. Tail end (-y): red tail lights and the gangway."""
    silver, jade, roof = "bac6c9", "15896e", "74838f"
    half, end = 11.62, 11.735
    # Bogies: hex wheelsets on the rails and side frames.
    for bogie in (-8.2, 8.2):
        for axle in (bogie - 1.05, bogie + 1.05):
            hexagon = [(axle + .42 * c, .364 + .42 * s) for c, s in
                       ((1, 0), (.5, .866), (-.5, .866), (-1, 0), (-.5, -.866), (.5, -.866))]
            piece.extrude(hexagon, -.8, .8, DARK, axis="x")
        for side in (-1, 1):
            piece.box((side * .93, bogie, .5), (.14, 3.1, .34), METAL)
    # Body: a hollow shell of flush faces. Glass, stripes and the window lights are tiles of the skin, never panels laid
    # over it: a mm offset is lost to the GLB's position quantization and z-fights at every distance while it moves.
    skin, out = 1.855, 1.925  # window band and doors; panels between the doors and the letterboard
    doors = (-8.1, -2.7, 2.7, 8.1)
    edges = [-half] + [y + s * .65 for y in doors for s in (-1, 1)] + [half]

    def slab(a, b, z0, z1, color):
        """Full-width body block; no face where it meets the end plate."""
        if -half < a and b < half:
            piece.box((0, (a + b) / 2, (z0 + z1) / 2), (out * 2, b - a, z1 - z0), color)
            return
        # Open, uncapped: only the faces anyone sees (flanks, underside, the ledge under the windows), so no hidden
        # face lies on a neighbouring slab's.
        quads = [[(out, a, z0), (out, b, z0), (out, b, z1), (out, a, z1)],
                 [(-out, b, z0), (-out, a, z0), (-out, a, z1), (-out, b, z1)]]
        if z0 in (.95, 2.62):
            quads.append([(-out, b, z0), (out, b, z0), (out, a, z0), (-out, a, z0)])
        if z1 == 1.75:
            quads.append([(-out, a, z1), (out, a, z1), (out, b, z1), (-out, b, z1)])
        for quad in quads:
            piece.add(quad, [(0, 1, 2, 3)], color)
        inner, facing = (b, 1) if a == -half else (a, -1)
        if -half < inner < half:
            panel(piece, 0, inner, (z0 + z1) / 2, out * 2, z1 - z0, facing, color)

    for a, b in zip(edges[::2], edges[1::2]):
        for z0, z1, color in ((.95, 1.07, silver), (1.07, 1.33, jade), (1.33, 1.75, silver)):
            slab(a, b, z0, z1, color)
    for z0, z1, color in ((2.62, 2.94, silver), (2.94, 3.02, jade), (3.02, 3.15, silver)):
        slab(-half, half, z0, z1, color)
    for y in doors:
        for jamb in (-.72, .72):
            piece.box((0, y + jamb, 2.185), (out * 2, .14, .87), silver, caps=False)  # ends buried in the slabs
        floor = [(-skin, y - .65, .95), (-skin, y + .65, .95), (skin, y + .65, .95), (skin, y - .65, .95)]
        piece.add(floor, [(0, 1, 2, 3)], silver)  # the doorway's underside, between the slabs
    mullions = [(a + b) / 2 for a, b in zip(edges[::2], edges[1::2]) if high and b - a > 3]
    for y in mullions:
        piece.box((0, y, 2.185), (out * 2, .12, .87), silver, caps=False)

    for side in (-1, 1):
        plane = side * skin
        for a, b in zip(edges[::2], edges[1::2]):  # window bay: glass with the lit ceiling strip at its top
            glass, strip = (a + .15, 1.84, b - .15, 2.56), (a + .25, 2.45, b - .25, 2.55)
            frame(piece, plane, side, (a, 1.75, b, 2.62), glass, silver)
            frame(piece, plane, side, glass, strip, GLASS)
            frame(piece, plane, side, strip, None, WARM, 2)
        for y in doors:
            glass = (y - .5, 1.9, y + .5, 2.6)
            frame(piece, plane, side, (y - .65, .95, y + .65, 2.62), glass, silver)
            frame(piece, plane, side, glass, None, GLASS)
    # The backstop: dark, well inside the shell, so a sub-pixel seam never shows the sky through the car.
    piece.box((0, 0, 1.85), (2.4, 2 * half - .6, 1.5), DARK)
    section = [(-1.925, 3.15), (1.925, 3.15), (1.925, 3.22), (1.75, 3.36), (1.3, 3.44), (-1.3, 3.44),
               (-1.75, 3.36), (-1.925, 3.22)]
    piece.extrude(section, -half, half, roof)
    for y in (-5.5, 5.5):
        piece.box((0, y, 3.5), (1.5, 2.6, .12), METAL)
    if high:
        for y in (-3.6, 3.6):
            piece.box((0, y, .75), (2.4, 4.2, .4), METAL)

    def end_plate(facing, xs, zs, paint):
        """The end face, flush tiles; none beside the recessed window band."""
        def body(x, z):
            return None if abs(x) > skin and 1.75 < z < 2.62 else paint(abs(x), z) or (silver, 0)
        flush(piece, facing * half, facing, sorted({s * x for x in (skin, out, *xs) for s in (-1, 1)}),
              sorted({.95, 1.75, 2.62, 3.15, *zs}), body)

    # Head end (+y). Lamps and the gangway stand on the end plate, never into the body, where their faces would tie.
    lamp, depth = (half + end) / 2, end - half
    end_plate(1, (1.65, 1.45), (1.3, 1.7, 1.8, 2.7), lambda x, z: (GLASS, 0) if x < 1.45 and 1.8 < z < 2.7
              else (jade, 0) if x < 1.65 and 1.3 < z < 1.7 else None)
    piece.box((0, lamp, 3.0), (1.7, depth, .2), WARM, 2)
    for x in (-1.3, 1.3):
        piece.box((x, lamp, 1.25), (.42, depth, .22), WARM, 2)
    piece.box((0, end - .1, .88), (3.3, .2, .16), METAL)
    # Tail end (-y): cab windows either side of the gangway, the gangway door's glass over it.
    end_plate(-1, (1.575, .725, .625, .45), (1.6, 1.975, 2.725, 2.95, 3.0), lambda x, z: (GLASS, 0) if (
        x < .45 and 1.6 < z < 3.0 or .725 < x < 1.575 and 1.975 < z < 2.725) else None)
    for x in (-1.15, 1.15):
        piece.box((x, -lamp, 1.25), (.3, depth, .18), RED, 3)
    piece.box((0, -lamp, 1.95), (1.25, depth, 2.0), DARK)
    piece.box((0, -end + .1, .72), (.3, .2, .2), METAL)
