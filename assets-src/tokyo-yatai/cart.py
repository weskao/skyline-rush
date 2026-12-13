"""Shared rolling chassis and pitched roof for the two metre-scale yatai carts."""

from math import cos, pi, sin

WOOD, DARK, EDGE = "5b3c28", "34271f", "78563a"
STEEL, IRON = "a4a8a6", "33383a"


def _wheel(piece, x, y, radius):
    sides = 8
    rings = ((-.044, .82), (-.044, 1), (.044, 1), (.044, .82))
    vertices = [
        (x + radius * scale * cos(i * pi / 4), y + inset,
         radius * (1 + scale * sin(i * pi / 4)))
        for inset, scale in rings for i in range(sides)
    ]
    for j, tone in enumerate((EDGE, IRON, EDGE, DARK)):
        # Join all rings, including the inside wall of the open rim.
        a, b = j * sides, (j + 1) % len(rings) * sides
        faces = [(a + i, b + i, b + (i + 1) % sides, a + (i + 1) % sides) for i in range(sides)]
        piece.add(vertices, faces, tone)
    for i in range(8):
        dx, dz = cos(i * pi / 4), sin(i * pi / 4)
        two_sided_strap(piece, (x + .045 * dx, y, radius + .045 * dz),
                        (x + radius * .85 * dx, y, radius * (1 + .85 * dz)), .034, EDGE if i % 2 else WOOD)
    profile = [(x + .064 * cos(i * pi / 3), radius + .064 * sin(i * pi / 3)) for i in range(6)]
    piece.extrude(profile, y - .053, y + .053, IRON)


def two_sided_strap(piece, start, end, width, color):
    from mathutils import Vector
    start, end = Vector(start), Vector(end)
    side = (end - start).cross(Vector((0, 1, 0))).normalized() * (width * .5)
    points = [start - side, start + side, end + side, end - side]
    piece.add(points + points, [(0, 1, 2, 3), (7, 6, 5, 4)], color)


def chassis(piece, half_width, half_depth, *, axle_x, radius, axle_end, deck):
    """Opposed wheels ride on the same axle, with bearings hung from the timber bed."""
    for side in (-1, 1):
        _wheel(piece, axle_x, side * (axle_end - .025), radius)
        y = side * (half_depth - .045)
        piece.box((0, y, deck - .042), (half_width * 2, .09, .11), DARK)
        piece.box((axle_x, y * .76, (deck + radius) / 2), (.13, .09, deck - radius + .07), IRON)
        for x in (-half_width + .075, half_width - .075):
            piece.box((x, y, deck / 2), (.075, .074, deck), WOOD, caps=False)
    axle = [(axle_x + .031 * cos(i * pi / 3), radius + .031 * sin(i * pi / 3)) for i in range(6)]
    piece.extrude(axle, -axle_end, axle_end, STEEL)
    for x in (-half_width + .075, half_width - .075):
        piece.box((x, 0, deck - .045), (.108, half_depth * 2, .1), WOOD)
    for y in (-half_depth + .08, half_depth - .08):
        piece.beam((-half_width - .27, y, deck + .21), (-half_width + .15, y, deck + .21), .059, EDGE)
        piece.beam((-half_width - .18, y, deck + .19), (-half_width + .01, y, deck - .03), .036, IRON, caps=False)


def frame(piece, width, depth, eave, bed):
    for sx in (-1, 1):
        x = sx * (width / 2 - .075)
        for sy in (-1, 1):
            y = sy * (depth / 2 - .09)
            piece.box((x, y, (bed + eave) / 2), (.077, .077, eave - bed), WOOD)
            two_sided_strap(piece, (x, y, eave - .28), (x - sx * .25, y, eave - .035), .047, EDGE)
        piece.box((x, 0, eave - .047), (.088, depth, .094), DARK)
    for y in (-depth / 2 + .09, depth / 2 - .09):
        piece.box((0, y, eave - .04), (width, .08, .08), WOOD)


def roof(piece, half_width, half_depth, eave, rise, *, canvas):
    """A shallow skin over an open ridge and rafters. Use individual folds or plank seams."""
    ridge = eave + rise
    thickness = .025 if canvas else .037
    section = [(-half_depth, eave), (0, ridge), (half_depth, eave)]
    shades = ("e0c59a", "ceb48f", "dbc29f", "d3b792", "e3c9a4") if canvas else (
        "574538", "4c4037", "605043", "554538", "493d36", "5a4939", "514438")
    plank = 2 * half_width / len(shades)
    for i, shade in enumerate(shades):
        start = -half_width + i * plank
        end = start + plank
        ridge_height = ridge - (.007 if i % 2 else 0)
        profile = [section[0], (0, ridge_height), section[2]]
        for (y0, z0), (y1, z1) in zip(profile, profile[1:]):
            points = [(start, y0, z0), (end, y0, z0), (end, y1, z1), (start, y1, z1)]
            underside = [(x, y, z - thickness) for x, y, z in points]
            piece.add(points + underside, [(0, 1, 2, 3), (7, 6, 5, 4)], shade)
    for x in (-half_width + .08, half_width - .08):
        for side in (-1, 1):
            piece.beam((x, side * (half_depth - .02), eave - thickness - .027),
                       (x, 0, ridge - .07), .052, EDGE, caps=False)
    for y, z in ((0, ridge - .055), (-half_depth + .025, eave - .026), (half_depth - .025, eave - .026)):
        piece.box((0, y, z), (half_width * 2, .045, .045), EDGE if canvas else DARK)
