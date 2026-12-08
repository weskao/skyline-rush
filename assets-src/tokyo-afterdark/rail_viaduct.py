"""The 4880-5300 m rail viaduct: drivable deck span, its High trim, the end portal and the commuter car.

Kit frame: x across the road, y along it (+y = forward), z up; the layout scales z by TOKYO_RAIL.heightScale.
Within |x| <= 12.5 the deck's top stays at 8.40-8.55 (drivable-structures.md): slabs at 8.44, rail heads at 8.55.
"""

from kit_pieces import DARK, GLASS, METAL, RED, STONE, WARM, YELLOW, panel

CONCRETE, PALE = "969b9e", "8a9096"
GIRDER, MAST = "41594f", "4f5a66"  # painted steel girder green and galvanised mast grey (rail-overpass-reference.png)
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
    # rail-overpass-reference.png: a painted steel plate girder on each deck edge and overhead-line masts on the parapet.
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
    """High underpass downlights in the rail_span frame, one amber batch (station-underpass.png): flat panels under the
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
    # Body: recessed core, full-width panels between the doors, letterboard and a rounded roof.
    piece.box((0, 0, 1.885), (3.71, 2 * half, 1.87), silver)
    doors = (-8.1, -2.7, 2.7, 8.1)
    edges = [-half] + [y + s * .65 for y in doors for s in (-1, 1)] + [half]
    for a, b in zip(edges[::2], edges[1::2]):
        piece.box((0, (a + b) / 2, 1.35), (3.85, b - a, .8), silver)
        for side in (-1, 1):
            panel(piece, (a + b) / 2, side * 1.926, 1.2, b - a - .1, .26, side, jade, along_y=True)
    for y in doors:
        for jamb in (-.72, .72):
            piece.box((0, y + jamb, 2.185), (3.85, .14, .87), silver)
        for side in (-1, 1):
            panel(piece, y, side * 1.856, 2.25, 1.0, .7, side, GLASS, along_y=True)
    for a, b in zip(edges[::2], edges[1::2]):
        for side in (-1, 1):
            panel(piece, (a + b) / 2, side * 1.856, 2.2, b - a - .3, .72, side, GLASS, along_y=True)
            panel(piece, (a + b) / 2, side * 1.857, 2.5, b - a - .5, .1, side, WARM, 2, along_y=True)
        if high and b - a > 3:
            piece.box((0, (a + b) / 2, 2.185), (3.85, .12, .87), silver)
    piece.box((0, 0, 2.885), (3.85, 2 * half, .53), silver)
    for side in (-1, 1):
        panel(piece, 0, side * 1.926, 2.98, 2 * half - .4, .08, side, jade, along_y=True)
    section = [(-1.925, 3.15), (1.925, 3.15), (1.925, 3.22), (1.75, 3.36), (1.3, 3.44), (-1.3, 3.44),
               (-1.75, 3.36), (-1.925, 3.22)]
    piece.extrude(section, -half, half, roof)
    for y in (-5.5, 5.5):
        piece.box((0, y, 3.5), (1.5, 2.6, .12), METAL)
    if high:
        for y in (-3.6, 3.6):
            piece.box((0, y, .75), (2.4, 4.2, .4), METAL)
    # Head end (+y).
    face = half + .001
    panel(piece, 0, face, 2.25, 2.9, .9, 1, GLASS)
    panel(piece, 0, face + .001, 1.5, 3.3, .4, 1, jade)
    piece.box((0, end - .06, 3.0), (1.7, .12, .2), WARM, 2)
    for x in (-1.3, 1.3):
        piece.box((x, end - .06, 1.25), (.42, .12, .22), WARM, 2)
    piece.box((0, end - .1, .88), (3.3, .2, .16), METAL)
    # Tail end (-y).
    panel(piece, 0, -face, 2.3, .9, 1.4, -1, GLASS)
    for x in (-1.15, 1.15):
        panel(piece, x, -face, 2.35, .85, .75, -1, GLASS)
        piece.box((x, -end + .06, 1.25), (.3, .12, .18), RED, 3)
    piece.box((0, -end + .06, 1.95), (1.25, .12, 2.0), DARK)
    piece.box((0, -end + .1, .72), (.3, .2, .2), METAL)
