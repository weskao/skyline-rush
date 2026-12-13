"""TOK-IZAKAYA-01, ground-centred in metres, with the street on Blender −Y."""

from kit_pieces import panel

FRONT = -2.67
FRAME = "34271f"
TIMBER = "5b3c28"
EDGE = "906345"
ROOF = "344255"
PLASTER = "a99a8c"
GLOW = 1


def frontage_roof(piece, medium):
    half = 4.12 if medium else 4.14
    ridge = 6.65 if medium else 6.71
    piece.extrude([(-2.94, 5.71), (2.83, 5.71), (2.83, 5.9),
                   (.07, ridge - .05), (-.07, ridge), (-2.94, 5.94)],
                  -half, half, ROOF, axis="x")
    if medium:
        piece.extrude([(-3.56, 2.72), (-2.53, 3.04), (-2.53, 3.20),
                       (-3.56, 2.85)], -4., 4., ROOF, axis="x")
        return
    # Rafters terminate under the courses rather than drawing dark bars over their top.
    piece.extrude([(-3.56, 2.72), (-2.53, 3.03), (-2.53, 3.10),
                   (-3.56, 2.80)], -4., 4., FRAME, axis="x")
    for x in (-3.63, -1.8, 0., 1.8, 3.63):
        vertices = [(x + dx, y, z + dz) for y, z in ((-3.53, 2.715), (-2.56, 3.005))
                    for dx, dz in ((-.048, 0), (.048, 0), (.048, .09), (-.048, .09))]
        piece.add(vertices, [(0, 4, 5, 1), (1, 5, 6, 2), (3, 7, 4, 0)], EDGE)
    for x in (-3.05, 3.05):
        piece.beam((x, -2.69, 2.31), (x, -3.32, 2.75), .083, TIMBER, caps=False)
    # Each course shares alternating convex rolls and concave channels at its edge.
    # The two courses step at the overlap so the seams read under raking light.
    n = 9
    for front, rear in (((-3.56, 2.81), (-3.01, 2.965)), ((-3.037, 2.98), (-2.53, 3.15))):
        points = [(8 * i / (2 * n) - 4, y, z + (.106 if i % 2 == 0 else 0))
                  for y, z in (front, rear) for i in range(2 * n + 1)]
        for i in range(2 * n):
            stride = 2 * n + 1
            tone = ("3c5065", "46596b", "3b4759")[(i // 2) % 3] if i % 2 else ROOF
            piece.add(points[i:i + 2] + points[stride + i:stride + i + 2], [(0, 1, 3, 2)], tone)
    # Open U gutter, with a fall into the left downpipe.
    gutter = [(-3.535, 2.821), (-3.545, 2.752), (-3.482, 2.72), (-3.435, 2.76)]
    for (y0, z0), (y1, z1) in zip(gutter, gutter[1:]):
        piece.add([(-4, y0, z0 - .018), (-4, y1, z1 - .018), (4, y1, z1), (4, y0, z0)],
                  [(0, 1, 2, 3)], "413735")
    piece.beam((-3.72, -3.46, 2.73), (-3.72, -2.77, 2.4), .075, "594b43", caps=False)
    piece.beam((-3.72, -2.77, 2.4), (-3.72, -2.77, .23), .075, "594b43", caps=False)
    for y, z in ((-2.20, 6.13), (-.71, 6.56), (1.13, 6.41)):
        piece.add([(-4.13, y, z), (4.13, y, z), (4.13, y + .06, z + .02), (-4.13, y + .06, z + .02)],
                  [(0, 1, 2, 3)], "50647a")


def lower_shell(piece):
    piece.box((0, 0, .115), (7.93, 5.66, .23), "666260")
    piece.box((0, .02, 4.27), (7.6, 5.34, 2.86), PLASTER)
    # The street floor is an open bay. These three outside walls cap its side and back elevations.
    x, front, rear = 3.8, FRONT, 2.69
    piece.add([(-x, front, .23), (-x, rear, .23), (x, rear, .23), (x, front, .23),
               (-x, front, 2.84), (-x, rear, 2.84), (x, rear, 2.84), (x, front, 2.84)],
              [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)], "8f8479")


def shallow_room(piece, medium):
    # Baked warm colour on recess surfaces survives the opaque two-material pipeline.
    piece.add([(-3.8, -2.66, .237), (3.8, -2.66, .237), (3.8, .64, .237), (-3.8, .64, .237)],
              [(0, 1, 2, 3)], "8a6041")
    panel(piece, 0, .63, 1.54, 7.6, 2.62, -1, "936d50")
    piece.add([(-3.8, FRONT, .23), (-3.8, .64, .23), (3.8, .64, .23), (3.8, FRONT, .23),
               (-3.8, FRONT, 2.84), (-3.8, .64, 2.84), (3.8, .64, 2.84), (3.8, FRONT, 2.84)],
              [(0, 1, 5, 4), (2, 3, 7, 6)], "4c3528")
    panel(piece, -.16, -1.13, .60, 5.52, .73, -1, TIMBER)
    piece.add([(-2.99, -1.195, 1.045), (2.67, -1.195, 1.045), (2.67, -.48, 1.045), (-2.99, -.48, 1.045),
               (-2.99, -1.195, .975), (2.67, -1.195, .975)],
              [(0, 1, 2, 3), (4, 5, 1, 0)], EDGE)
    if medium:
        panel(piece, -.35, .602, 1.9, 3.3, .12, -1, "cd834a", GLOW)
        return
    panel(piece, 0, .619, .62, 7.58, .76, -1, "593c2b")
    for height in (1.39, 1.83):
        piece.add([(-2.44, .24, height), (1.64, .24, height), (1.64, .63, height), (-2.44, .63, height),
                   (-2.44, .24, height - .075), (1.64, .24, height - .075)],
                  [(0, 1, 2, 3), (4, 5, 1, 0)], EDGE)
        panel(piece, -.4, .607, height + .18, 3.96, .28, -1, "b18150", GLOW)
        for i, x in enumerate((-2.08, -.91, .63)):
            w = .064 + .016 * (i % 2)
            h = .24 + .035 * (i % 3)
            z = height + .038
            # Bottles have two visible sides from the street and a real shoulder and neck profile.
            piece.add([(x - w, .22, z), (x + w, .22, z), (x + w, .22, z + h * .66),
                       (x + w * .48, .22, z + h * .8), (x + w * .48, .22, z + h),
                       (x - w * .48, .22, z + h), (x - w * .48, .22, z + h * .8),
                       (x - w, .22, z + h * .66), (x, .43, z), (x, .43, z + h)],
                      [(0, 1, 2, 3, 4, 5, 6, 7), (1, 8, 9, 4), (8, 0, 5, 9)],
                      ("55483a", "805b3a", "475148")[i % 3])
    for x in (-2.38, -.90, .65):
        p = [(x + dx, -1.61 + dy, z) for z in (.70, .755)
             for dx, dy in ((-.21, -.18), (.21, -.18), (.21, .18), (-.21, .18))]
        piece.add(p, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], EDGE)
        for side in (-1, 1):
            outer = x + side * .17
            inner = x + side * .105
            piece.add([(outer, -1.75, .237), (inner, -1.75, .237),
                       (inner, -1.76, .70), (inner + side * .045, -1.76, .70),
                       (outer, -1.47, .237), (inner + side * .045, -1.48, .70)],
                      [(0, 1, 2, 3)[::side * -1], (0, 3, 5, 4)[::side * -1]], FRAME)
    piece.cylinder(-1.22, -.87, 2.38, .25, .14, FRAME, top=.08, sides=4)
    panel(piece, -1.22, -1.12, 2.39, .29, .083, -1, "fff0c2", GLOW)
    # The window-side table sits in front of the bar with its frame on the raised floor.
    x, y = 2.58, -1.90
    points = [(x + dx, y + dy, z) for z in (.90, .965)
              for dx, dy in ((-.47, -.32), (.47, -.32), (.47, .32), (-.47, .32))]
    piece.add(points, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], EDGE)
    for side in (-1, 1):
        panel(piece, x + side * .32, y - .22, .57, .087, .67, -1, FRAME)

def timber_front(piece, medium):
    def face(x, z, width, height, tone, *, depth=FRONT, light=0):
        panel(piece, x, depth, z, width, height, -1, tone, light)

    face(0, 2.61, 7.6, .44, TIMBER)
    face(-3.32, 1.34, .96, 2.22, TIMBER)
    face(3.68, 1.34, .24, 2.22, TIMBER)
    face(2.06, .49, 3.19, .52, FRAME)
    face(2.06, .755, 3.25, .07, EDGE)
    face(-.59, 1.34, .124, 2.22, FRAME)
    face(.48, 1.34, .14, 2.22, EDGE)
    face(0, .266, 5.7, .062, EDGE)
    face(0, 4.56, 5.28, 1.62, FRAME)
    for x, tone in ((-1.674, "a16f48"), (0, "c18b55"), (1.674, "ab7950")):
        face(x, 4.56, 5.02 / 3, 1.38, tone, depth=-2.69, light=GLOW)
    slats = 4 if medium else 10
    for i in range(slats):
        x = (i + .5) * 5.02 / slats - 2.51
        face(x, 4.56, .07, 1.4, TIMBER, depth=-2.71)
    for z in (4.01, 4.54, 5.19):
        face(0, z, 5.18, .08, EDGE, depth=-2.72)
    if medium:
        for x in (1.04, 1.82, 2.60, 3.40):
            face(x, 1.58, .103, 1.58, EDGE, depth=-2.69)
        return
    for x in (-2.87, 3.57):
        piece.beam((x, -2.68, .23), (x, -2.68, 2.7), .14, FRAME, caps=False)
    for i in range(10):
        x = .69 + i * .30
        piece.add([(x, -2.66, .78), (x + .07, -2.66, .78), (x + .07, -2.66, 2.39),
                   (x, -2.66, 2.39), (x + .08, -2.58, .78), (x + .08, -2.58, 2.39)],
                  [(0, 1, 2, 3), (1, 4, 5, 2)] if i % 2 else [(0, 1, 2, 3), (4, 0, 3, 5)],
                  TIMBER if i % 2 else EDGE)
    face(2.04, 1.46, 3.09, .075, FRAME, depth=-2.678)
    face(-.065, 1.63, .95, .07, EDGE, depth=-2.68)
    face(-.065, 1.39, .04, 2.08, TIMBER, depth=-2.682)
    face(-.52, 1.04, .075, .12, "b58c59", depth=-2.70)
    for x in (-3.05, 3.05):
        piece.beam((x, -2.69, 2.53), (x, -3.04, 2.53), .055, TIMBER, caps=False)
    face(-3.44, 1.53, .26, .36, FRAME, depth=-2.72)
    face(-3.44, 1.53, .19, .29, "ffcd91", depth=-2.73, light=GLOW)
    piece.add([(1.68, -3.13, 0), (2.24, -3.13, 0), (2.24, -2.98, 1.01),
               (1.68, -2.98, 1.01), (1.96, -2.86, 0)],
              [(0, 1, 2, 3), (1, 4, 2), (4, 0, 3)], TIMBER)
    piece.add([(1.73, -3.112, .16), (2.19, -3.112, .16), (2.19, -2.99, .94), (1.73, -2.99, .94)],
              [(0, 1, 2, 3)], "252e34")
    face(1.96, .79, .29, .021, "d9c7aa", depth=-3.019)
    face(1.93, .67, .23, .016, "c3b29b", depth=-3.039)

def izakaya(piece, medium):
    lower_shell(piece)
    frontage_roof(piece, medium)
    shallow_room(piece, medium)
    timber_front(piece, medium)
