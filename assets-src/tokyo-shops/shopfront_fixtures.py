"""Lamps, pipes and flush wall cladding shared by the six detail storefronts (shopfronts.py).

Frame: metres, Blender Z up, street front -Y (glTF +Z). Every lamp is geometry with an emissive lens on the
"Shop glow" batch (light=1): no point light, no texture, no extra draw.

Knobs:
  gooseneck(x, wall, z, reach, drop, medium)       wall plate, curved arm, conical shade, lit lens below
  wall_lantern(x, wall, z, medium)                 bracket, cap, lit four- or six-sided body, base
  hanging_bulb(x, y, top, drop, medium)            cord, small shade and lit bulb
  downpipe(x, y, bottom, top, medium)              hopper head, pipe, wall clips and a kicked-out shoe
  cladding(xs, zs, y, colour_of)                   one flush grid on the plane y facing -Y, shared corners
  joints(start, end, pitch, seam)                  grid edges with a narrow seam strip at every joint
  open_slab(left, right, bottom, top, front, depth, colour)
                                                   a wall slab without its street face, for cladding to close
Variant nodes: none (pieces of the shop_detail_* nodes).
Used by: shopfronts.py, shopfront_traditional.py.
"""

METAL = "353e46"
LENS = "ffd9a0"


def gooseneck(piece, x, wall, z, *, reach=.42, drop=.12, medium=False, color=METAL):
    """Wall-mounted sign or window lamp. `wall` is the wall plane (y), `z` the arm's root height."""
    tip = wall - reach
    piece.box((x, wall - .02, z - .09), (.09, .04, .22), color)
    if medium:
        piece.beam((x, wall - .02, z), (x, tip, z + .04), .045, color)
    else:
        bend = (x, wall - reach * .5, z + .15)
        piece.beam((x, wall - .02, z), bend, .04, color)
        piece.beam(bend, (x, tip, z + .04), .04, color)
    sides = 4 if medium else 6
    low = z + .04 - drop
    piece.cylinder(x, tip, low, .15, drop, color, top=.045, sides=sides)
    piece.cylinder(x, tip, low - .018, .125, .02, LENS, sides=sides, light=1)


def wall_lantern(piece, x, wall, z, *, medium=False, color="2c2621", glass="ffc777"):
    """Lantern standing off the wall on a bracket; `z` is the middle of its lit body."""
    y = wall - .2
    piece.beam((x, wall - .01, z + .2), (x, y, z + .2), .04, color)
    sides = 4 if medium else 6
    piece.cylinder(x, y, z + .13, .11, .07, color, top=.03, sides=sides)
    piece.cylinder(x, y, z - .13, .085, .26, glass, sides=sides, light=1)
    if not medium:
        piece.cylinder(x, y, z - .17, .06, .045, color, top=.09, sides=sides)


def hanging_bulb(piece, x, y, top, *, drop=.45, medium=False, shade="2d2a27", glass="ffe0a3"):
    """Bare shop bulb under a small shade, hung on a cord from `top`."""
    low = top - drop
    if not medium:
        piece.beam((x, y, top), (x, y, low + .07), .014, shade, caps=False)
    sides = 4 if medium else 6
    piece.cylinder(x, y, low + .02, .09, .06, shade, top=.025, sides=sides)
    piece.cylinder(x, y, low - .07, .045, .1, glass, top=.06, sides=sides, light=1)


def downpipe(piece, x, y, bottom, top, *, medium=False, color="4a535b"):
    """Rain-water pipe on the wall plane y, its head under the eave at `top`."""
    piece.box((x, y - .07, top - .1), (.2, .14, .16), color)
    piece.cylinder(x, y - .07, bottom + .2, .045, top - bottom - .3, color, sides=4 if medium else 6)
    if medium:
        return
    piece.beam((x, y - .07, bottom + .22), (x, y - .2, bottom + .04), .09, color)
    for z in range(1, int((top - bottom) / 1.2)):
        piece.box((x, y - .04, bottom + z * 1.2), (.13, .08, .04), "6a737b")


def joints(start, end, pitch, seam=.018):
    """Grid edges from `start` to `end`: cells about `pitch` long, a `seam` strip at every inner joint.
    Returns (edges, seams): seams is the set of cell indices that are joint strips."""
    count = max(1, round((end - start) / pitch))
    step = (end - start) / count
    edges, seams = [start], set()
    for k in range(1, count):
        at = start + k * step
        edges.append(at - seam / 2)
        seams.add(len(edges) - 1)
        edges.append(at + seam / 2)
    edges.append(end)
    return edges, seams


def cladding(piece, xs, zs, y, colour_of):
    """Flush grid on the plane y facing -Y: cells share every corner, so there is no T-junction and nothing is
    layered over another face (3d-asset-pipeline item 35). colour_of(i, j) -> hex or (hex, light)."""
    columns = len(xs)
    vertices = [(x, y, z) for z in zs for x in xs]
    groups = {}
    for j in range(len(zs) - 1):
        for i in range(columns - 1):
            spec = colour_of(i, j)
            colour, light = spec if isinstance(spec, tuple) else (spec, 0)
            a = j * columns + i
            groups.setdefault((colour, light), []).append((a, a + 1, a + columns + 1, a + columns))
    for (colour, light), faces in groups.items():
        piece.add(vertices, faces, colour, light)


def open_slab(piece, left, right, bottom, top, front, depth, colour):
    """A wall slab with its street face left open: `cladding` on the plane `front` closes it."""
    back = front + depth
    v = [(left, front, bottom), (right, front, bottom), (right, back, bottom), (left, back, bottom),
         (left, front, top), (right, front, top), (right, back, top), (left, back, top)]
    piece.add(v, [(3, 2, 1, 0), (4, 5, 6, 7), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], colour)
