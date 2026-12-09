"""Street-facing display and canopy details for three traditional Tokyo shops."""

WOOD = "75503a"
STEEL = "4c5660"
AWNING_BACK = -2.34
AWNING_FRONT = -3.28
AWNING_TOP = 3.18
AWNING_EDGE = 2.65
FLOOR = .168


def _stock(piece, x, y, z, w, d, h, color, light=0):
    """Six-sided silhouette for fruit, cabbage heads and elongated bread."""
    rim = [(-w, 0), (-w * .62, -d), (w * .62, -d), (w, 0), (w * .62, d), (-w * .62, d)]
    vertices = [(x + u, y + v, z) for u, v in rim] + [(x, y + d * .12, z + h)]
    piece.add(vertices, [(i, (i + 1) % 6, 6) for i in range(6)], color, light)


def produce(piece, x, width, medium):
    for edge in (-1, 1):
        piece.box((x + edge * (width / 2 - .07), -2.73, .414), (.13, .22, .50), "5b4030")
    piece.box((x, -2.88, .49), (width, .09, .12), WOOD)
    colors = ("d58043", "a7ab51", "b65039") if x < 0 else ("bc4b34", "d69b40", "93a958")
    left, right = x - width / 2, x + width / 2
    for row, (y, z) in enumerate(((-3.00, .75), (-2.68, .94))):
        # The folded tray gives both rows a real inclined display and a slatted front.
        profile = [(y - .037, z - .043), (y + .32, z + .073), (y + .32, z + .116),
                   (y + .003, z + .03), (y - .037, z + .03)]
        piece.extrude(profile, left, right, "a6744b" if row == 0 else WOOD, axis="x")
        count = 5 if medium else 10
        for i in range(count):
            u = left + (i + .5) * width / count
            group = min(2, i * 3 // count)
            y_pos = y + .105 + (i % 2) * .06
            radius = min(width / count * .42, (.148, .102, .124)[group])
            _stock(piece, u, y_pos, z + .056 + (i % 2) * .015, radius,
                   radius * (1.18 if row == 1 else .81), radius * (.91 if group == 1 else .70),
                   colors[group], 1)
        if not medium:
            for ratio in (-1 / 6, 1 / 6):
                u = x + width * ratio
                piece.beam((u, y + .026, z + .035), (u, y + .31, z + .12), .036, "b08057", caps=False)


def _shutter(piece, x, y, width, medium):
    height = 2.25
    count = 8 if medium else 18
    pitch = height / count
    for i in range(count):
        z = FLOOR + i * pitch
        for z0, y0, z1, y1, color in (
            (z, y, z + pitch * .27, y - .026, "55616b"),
            (z + pitch * .27, y - .026, z + pitch, y, "404a53"),
        ):
            piece.add([(x - width / 2, y0, z0), (x + width / 2, y0, z0),
                       (x + width / 2, y1, z1), (x - width / 2, y1, z1)], [(0, 1, 2, 3)], color)
    for side in (-1, 1):
        piece.box((x + side * width / 2, y + .012, FLOOR + height / 2), (.073, .088, height), STEEL)


def bookshop_front(piece, width, front, medium):
    _shutter(piece, -width * .258, front - .116, width * .383, medium)
    x = width * .33
    for side in (-1, 1):
        piece.box((x + side * .57, -2.73, .57), (.092, .49, .80), "69503c")
    for row, z in enumerate((.34, .63, .96)):
        piece.box((x, -2.74, z), (1.16, .50, .062), "9c7252", 1)
        colors = ("dbb887", "af674f", "70898a", "b9a586", "879271")
        count = 5 if medium else 8
        for i in range(count):
            u = x - .50 + (i + .5) / count
            h = .14 + .037 * ((i + 2 * row) % 3)
            bottom = z + .032
            y = -2.93 + .024 * ((i + row) % 2)
            book_width = (.068 if medium else .045) * (1 + (i % 3) * .26)
            # Boards and a fore-edge leave real gaps between the books.
            piece.add([(u - book_width, y, bottom), (u + book_width, y, bottom),
                       (u + book_width + .03, y + .06, bottom + h), (u - book_width + .03, y + .06, bottom + h),
                       (u + book_width, y + .074, bottom)], [(0, 1, 2, 3), (1, 4, 2)], colors[(i + 2 * row) % 5], 1)
    if medium:
        return
    for row in range(10):
        z = 2.95 + row * .19
        for side in (-1, 1):
            x = -width / 2 + .18 + side * .10
            y = -2.48 + .04 * (row % 3)
            piece.add([(x - .11, y + .015, z), (x, y - .018, z - .10),
                       (x + .12, y, z + .015), (x + .022, y + .03, z + .12)],
                      [(0, 1, 2, 3)], "647659" if row % 3 == 1 else "4f6145")


def bakery_display(piece, medium):
    x = 1.19
    piece.box((x, -2.04, .499), (2.09, .61, .66), WOOD)
    for edge in (-1, 1):
        u = x + edge * 1.018
        piece.beam((u, -2.36, .84), (u, -2.12, 1.73), .049, "746750")
    piece.box((x, -2.10, 1.73), (2.09, .35, .054), "9f825e")
    for row, (y, z) in enumerate(((-2.19, .84), (-2.11, 1.15), (-2.03, 1.46))):
        piece.box((x, y, z), (2.04, .38, .045), "a17c52")
        piece.box((x, y - .203, z + .008), (1.99, .033, .026), "bd9a72", 1)
        count = 4 if medium else 7
        for i in range(count):
            u = x - .85 + (i + .5) * 1.7 / count
            loaf = (i + row) % 3 == 0
            _stock(piece, u, y, z + .023, .119 if loaf else .080, .076 if loaf else .104,
                   .068 if loaf else .098, ("d09348", "bd7138", "efad64")[(i + row) % 3], 1)


def _awning_y(z):
    return AWNING_FRONT + (z - AWNING_EDGE) * (AWNING_BACK - AWNING_FRONT) / (AWNING_TOP - AWNING_EDGE)


def traditional_awning(piece, kind, width, color, medium, letter):
    top = AWNING_TOP
    front, back = AWNING_FRONT, AWNING_BACK
    edge = AWNING_EDGE
    left, right = -width / 2, width / 2
    piece.extrude([(front, edge - .073), (back, top - .073), (back, top), (front, edge)],
                  left, right, color, axis="x")
    for x in (left + .19, right - .19):
        piece.beam((x, front + .10, edge - .065), (x, back + .035, edge - .22), .066, STEEL)
    if kind == "greengrocer":
        count = 6 if medium else 10
        step = width / count
        for i in range(count):
            x = left + (i + .5) * step
            lower = [(x + step * u, front, edge + v) for u, v in
                     ((-.5, -.103), (-.28, -.167), (0, -.192), (.28, -.167), (.5, -.103))]
            inner = [(u, y, z + .026) for u, y, z in lower]
            edge_strip = [(j, j + 1, j + 6, j + 5) for j in range(4)]
            piece.add(lower + inner, edge_strip, "af9461")
            piece.add(inner + [(inner[-1][0], front, edge - .073), (inner[0][0], front, edge - .073)],
                      [tuple(range(7))], "52796d")
        piece.box((0, -2.95, 3.36), (width * .60, .16, .50), "bd915e")
        letter("八百屋", 0, -3.049, 3.36, width * .43, .36, "463022", 0)
        return

    bookshop = kind == "bookshop"
    ribs = 8 if medium and bookshop else 0 if medium else 16
    for i in range(ribs):
        x = left + (i + .5) * width / ribs
        rib = [(front + .014, edge + .004), (back - .014, top - .012),
               (back - .014, top + .032), (front + .014, edge + .038)]
        steel = ("76767b", "95634e", "505b65", "795042")[i % 4]
        piece.extrude(rib, x - .018, x + .018, steel if bookshop else "966457", axis="x", caps=False)

    # Lettering follows a fascia plate set ahead of the ribs.
    z0, z1 = edge + .027, top - .069
    half = width * (.33 if bookshop else .29)
    y0, y1 = _awning_y(z0) - .061, _awning_y(z1) - .061
    piece.add([(-half, y0, z0), (half, y0, z0), (half, y1, z1), (-half, y1, z1)],
              [(0, 1, 2, 3)], "805448" if bookshop else "955b50")
    start = len(piece.vertices)
    letter("古本" if bookshop else "パン", 0, 0, (z0 + z1) / 2, width * .40, .275, "f0cda1", 1)
    for i in range(start, len(piece.vertices)):
        x, _, z = piece.vertices[i]
        piece.vertices[i] = (x, _awning_y(z) - .093, z)


def bakery_landings(piece, edge, h, medium):
    for y, z, landing in ((2.01, 5.12, 3.03), (-2.39, 8.06, 5.88)):
        x = edge + .597
        piece.box((x, y, z), (1.30, .76, .14), STEEL)
        piece.box((edge + 1.19, y, (landing + z - .070) / 2), (.061, .062, z - landing - .070), "59636d")
        piece.box((x, y, z - .074), (.23, .26, .027), "efb973", 1)
    for z in ((3.57,) if medium else (3.57, 5.84, h + .101)):
        x, y = -1.11, -.64 if z > h else -2.66
        piece.box((x, y, z + .088), (.79, .26, .176), "887463")
        for i in range(2 if medium else 3):
            _stock(piece, x - .26 + i * (.52 if medium else .26), y, z + .174, .145, .17, .29, "687b51")
