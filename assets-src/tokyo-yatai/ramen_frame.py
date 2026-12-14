"""Timber ramen cart structure based on the exploded reference. Front is -Y."""

from math import cos, pi, sin

from cart import DARK, EDGE, IRON, STEEL, WOOD

TIMBER = ("593b28", "63412b", "533625", "6a4630", "583927")


def _round_profile(x, z, radius, count, phase=0):
    return [(x + radius * cos(phase + 2 * pi * i / count), z + radius * sin(phase + 2 * pi * i / count))
            for i in range(count)]


def _wheel(piece, x, y, radius):
    sides = 8 if y < 0 else 6
    inner = _round_profile(x, radius, radius * .84, sides, -pi / 2)
    outer = _round_profile(x, radius, radius, sides, -pi / 2)
    rings = ((y - .042, inner), (y - .042, outer), (y + .042, outer), (y + .042, inner))
    rim_tones = (EDGE, IRON, EDGE, DARK)
    for i, tone in enumerate(rim_tones if y < 0 else rim_tones[:3]):
        plane_a, profile_a = rings[i]
        plane_b, profile_b = rings[(i + 1) % len(rings)]
        vertices = [(px, py, pz) for py, profile in ((plane_a, profile_a), (plane_b, profile_b))
                    for px, pz in profile]
        piece.add(vertices, [(j, j + sides, (j + 1) % sides + sides, (j + 1) % sides)
                             for j in range(sides)], tone)
    hub = _round_profile(x, radius, .055, 5 if y < 0 else 4, pi / 4)
    piece.extrude(hub, y - .049, y + .049, "886346")
    spokes = 8 if y < 0 else 6
    spoke_end = radius * (.89 if y < 0 else .85)
    for i in range(spokes):
        angle = 2 * pi * i / spokes
        dx, dz = cos(angle), sin(angle)
        vertices = [(x + r * dx - width * dz, y + inset, radius + r * dz + width * dx)
                    for inset in (-.012, .012)
                    for r, width in ((.041, -.02), (spoke_end, -.015), (spoke_end, .015), (.041, .02))]
        piece.add(vertices, [(0, 1, 2, 3), (7, 6, 5, 4)], EDGE if i % 2 else WOOD)


def _jack(piece, x, y, rail_z):
    across = ((-1, -1), (1, -1), (1, 1), (-1, 1)) if y < 0 else ((-1, -.7), (1, -.7), (0, 1))
    sides = len(across)
    for (z0, size0), (z1, size1), tone in (
        ((0, .044), (.036, .044), IRON),
        ((.036, .044), (.036, .021), "858079"),
        ((.036, .021), (rail_z - .085, .021), "645c54"),
        ((rail_z - .085, .048), (rail_z + .005, .043), IRON),
    ):
        vertices = [(x + dx * size, y + dy * size, z)
                    for z, size in ((z0, size0), (z1, size1)) for dx, dy in across]
        piece.add(vertices, [(i, (i + 1) % sides, (i + 1) % sides + sides, i + sides)
                             for i in range(sides)], tone)


def _undercarriage(piece, half_width, half_depth, bed):
    axle_x, radius, axle_end = -.35, .355, .66
    rail_z = bed - .045
    for side in (-1, 1):
        wheel_y = side * (axle_end - .025)
        _wheel(piece, axle_x, wheel_y, radius)
        rail_y = side * (half_depth - .14)
        piece.box((0, rail_y, rail_z), (half_width * 2, .087, .102), WOOD)
        piece.box((axle_x, rail_y, (bed + radius) / 2), (.13, .086, bed - radius + .07), IRON, caps=False)
        piece.extrude(_round_profile(rail_y, bed + .16, .039, 5 if side < 0 else 4), -half_width - .285, -half_width + .14,
                      EDGE, axis="x")
        if side < 0:
            # The serving side has the exposed fender above the wheel.
            guard_y = wheel_y - .043
            vertices = [(axle_x + r * cos(i * pi / 6), guard_y, radius + r * sin(i * pi / 6))
                        for r in (radius + .012, radius + .061) for i in range(7)]
            piece.add(vertices, [(i, i + 7, i + 8, i + 1) for i in range(6)], "664a37")
        for x in (-half_width + .075, half_width - .075):
            _jack(piece, x, rail_y, rail_z)
    piece.extrude(_round_profile(axle_x, radius, .027, 4), -axle_end, axle_end, STEEL, caps=False)
    for x in (-half_width + .075, .19, half_width - .075):
        piece.box((x, 0, rail_z), (.086, half_depth * 2, .091), EDGE, caps=False)


def _timber_ends(piece, half_width, half_depth, bed, eave):
    post_x, post_y = half_width - .077, half_depth - .087
    top = eave - .047
    for side in (-1, 1):
        x = side * post_x
        for y in (-post_y, post_y):
            piece.box((x, y, (bed + eave) / 2), (.098, .092, eave - bed), WOOD, caps=False)
        for z in (bed + .031, top):
            piece.box((x, 0, z), (.108, 2 * post_y, .065), EDGE, caps=False)
        for i, tone in enumerate(TIMBER):
            y = (2 * i / len(TIMBER) - 1) * post_y
            next_y = y + 2 * post_y / len(TIMBER)
            # Let the timbers stand proud of both sides of the planking.
            outer, inner = x + side * .012, x - side * .007
            piece.add([(outer, y, bed), (outer, next_y, bed), (outer, next_y, top), (outer, y, top)],
                      [(0, 1, 2, 3) if side > 0 else (3, 2, 1, 0)], tone)
            if i == 0:
                piece.add([(inner, -post_y, bed), (inner, post_y, bed),
                           (inner, post_y, top), (inner, -post_y, top)],
                          [(3, 2, 1, 0) if side > 0 else (0, 1, 2, 3)], WOOD)
    for y in (-post_y, post_y):
        piece.box((0, y, top), (2 * post_x, .069, .09), WOOD)
    for side in (-1, 1):
        x = side * post_x
        piece.beam((x, -post_y, top - .24), (x - side * .24, -post_y, top), .043, EDGE, caps=False)


def _canvas(piece, half_width, half_depth, eave):
    ridge = eave + .35
    # The two sloping canvas runs pull between the ridge and the rolled eaves.
    for side in (-1, 1):
        edge = side * (half_depth - .021)
        colors = ("d3b792", "dcc29e", "cfaf8b") if side < 0 else ("d7ba96",)
        for i, tone in enumerate(colors):
            x = half_width * (2 * i / len(colors) - 1)
            end = x + 2 * half_width / len(colors)
            points = [(x, 0, ridge - .014), (end, 0, ridge - .014), (end, edge, eave), (x, edge, eave)]
            face = (3, 2, 1, 0) if side < 0 else (0, 1, 2, 3)
            piece.add(points, [face], tone)
        underside = [(-half_width, 0, ridge - .039), (half_width, 0, ridge - .039),
                     (half_width, edge, eave - .025), (-half_width, edge, eave - .025)]
        piece.add(underside, [face[::-1]], "b89973")
        for x in (-half_width + .05, half_width - .05):
            piece.beam((x, edge, eave - .043), (x, 0, ridge - .055), .052, EDGE, caps=False)
        roll_sides = 6 if side < 0 else 4
        piece.extrude(_round_profile(edge, eave - .009, .021, roll_sides), -half_width, half_width,
                      "c8a678", axis="x")
    piece.extrude(_round_profile(0, ridge - .022, .022, 5), -half_width, half_width, "c8a678", axis="x")
    for x in (-half_width + .047, half_width - .047):
        piece.box((x, 0, eave - .063), (.053, 2 * half_depth - .044, .044), DARK, caps=False)
        piece.add([(x - .011, -.018, ridge - .006), (x + .011, -.018, ridge - .006),
                   (x + .011, .018, ridge - .006), (x - .011, .018, ridge - .006)],
                  [(0, 1, 2, 3)], WOOD)

    # Each tie follows the visible side of the eave roll and disappears into the fold.
    y, z = -half_depth + .021, eave - .009
    arc = [(y + .023 * cos(i * pi / 3), z + .023 * sin(i * pi / 3)) for i in range(1, 5)]
    for offset in (-.73, -.31, .31, .73):
        x = half_width * offset
        vertices = [(x + dx, py, pz) for dx in (-.014, .014) for py, pz in arc]
        piece.add(vertices, [(i, i + 1, i + 5, i + 4) for i in range(3)], "72563e")


def draw_ramen_frame(piece, width, depth, height, bed):
    _undercarriage(piece, width / 2 - .045, depth / 2 - .115, bed)
    _timber_ends(piece, width / 2, depth / 2, bed, height)
    _canvas(piece, (width + .22) / 2, (depth + .22) / 2, height)


def draw_ramen_stools(piece, width, depth, count):
    y = -depth / 2 - .333
    for i in range(count):
        x = (i - (count - 1) / 2) * width / (count + .4)
        piece.box((x, y, .435), (.314, .314, .05), EDGE)
        for sx, sy in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            offsets = ((-.023, -.023), (.023, -.023), (.023, .023), (-.023, .023))
            points = [(x + sx * inset + dx, y + sy * inset + dy, z)
                      for inset, z in ((.126, 0), (.095, .42)) for dx, dy in offsets]
            faces = [(j, (j + 1) % 4, (j + 1) % 4 + 4, j + 4) for j in range(4)]
            del faces[1 if sx < 0 else 3]
            piece.add(points, faces if sy < 0 else faces[1:], WOOD)
        for sy in (-1, 1):
            outer, inner = y + sy * .127, y + sy * .096
            points = [(x - .121, outer, .145), (x + .121, outer, .145),
                      (x + .121, outer, .179), (x - .121, outer, .179),
                      (x + .121, inner, .179), (x - .121, inner, .179)]
            faces = [(0, 1, 2, 3), (3, 2, 4, 5)]
            piece.add(points, faces if sy < 0 else [face[::-1] for face in faces], EDGE)
