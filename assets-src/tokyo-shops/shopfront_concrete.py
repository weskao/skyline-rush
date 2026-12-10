"""Flush concrete skins, sloped awnings, plan slabs and railings for the concrete detail storefronts.

Frame: metres, Blender Z up, street front -Y (glTF +Z). Each skin is built in a flat (u, v, z) frame facing -v, then
moved by `place` (the street wall, a rounded corner, an awning slope), so colour detail stays a flush tile of its own
surface (3d-asset-pipeline item 35) whatever shape the surface takes.

Knobs:
  placed(place, build)                                 run build(), then move its new vertices by place(x, y, z)
  seams(start, end, pitch, fixed, medium)              grid edges: fixed edges, plus formwork joints on High
  is_seam(a, b)                                        whether a grid cell is a joint strip
  clad(us, zs, place, colour_of, holes, depth)         flush grid with open, lined holes; colour_of(u0, u1, z0, z1)
                                                       -> hex or (hex, light)
  facade(left, right, zs, windows, colour_of, medium)  the street wall skin from x left to right, windows as holes
  bend(path)                                           place() along a plan polyline (u = length along it)
  band(path, offset, bottom, top, colour)              a slab along a plan path, `offset` out from it
  awning(left, right, edge, top, colours, ...)         sloped skin of strips, underside, lip, end caps and lettering
  plan_slab(outline, bottom, top, colour)              a convex counter-clockwise plan outline, extruded
  rail(path, z, medium, height)                        top rail and two-sided balusters along a plan path
Variant nodes: none (pieces of shop_detail_bookshop and shop_detail_bakery).
Used by: shopfront_bookshop.py, shopfront_bakery.py.
"""

from math import hypot

from kit_geometry import _planes
from shopfront_fixtures import cladding, joints

STEEL = "353e46"
FACADE = -2.36  # shopfronts.FACADE: the street wall plane
REVEAL = "5d5a55"


def placed(piece, place, build):
    start, part = len(piece.vertices), len(piece.parts)
    build()
    for n in range(start, len(piece.vertices)):
        piece.vertices[n] = place(*piece.vertices[n])
    for k in range(part, len(piece.parts)):
        first, count, planes = piece.parts[k]
        if planes is not None:  # closed parts hide faces inside them: re-measure them where they now stand
            piece.parts[k] = (first, count, _planes(piece.vertices, piece.faces[first:first + count]))


def seams(start, end, pitch, fixed=(), medium=False, seam=.018):
    """Fixed edges (window sides, floor lines) plus, on High, joints about `pitch` apart drawn as narrow cells;
    a joint that falls near a fixed edge is dropped."""
    inner = [f for f in fixed if start < f < end]
    keep = {start, end, *inner}
    if not medium:
        edges, strips = joints(start, end, pitch, seam)
        for s in strips:
            if all(abs((edges[s] + edges[s + 1]) / 2 - f) > .08 for f in inner):
                keep |= {edges[s], edges[s + 1]}
    return sorted(keep)


def is_seam(a, b):
    return b - a < .03


def clad(piece, us, zs, place, colour_of, holes=(), depth=.2):
    """Flush skin on the grid us x zs facing -v. A cell inside a hole (u0, u1, z0, z1) is left open and lined."""
    def hole(i, j):
        u, z = (us[i] + us[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
        return any(u0 < u < u1 and z0 < z < z1 for u0, u1, z0, z1 in holes)

    def build():
        rows = []
        for j in range(len(zs) - 1):
            runs, i = [], 0
            while i < len(us) - 1:
                k = i
                while k < len(us) - 1 and not hole(k, j):
                    k += 1
                if k > i:
                    runs.append((i, k))
                i = k + 1
            rows.append(tuple(runs))
        j = 0
        while j < len(rows):
            k = j
            while k + 1 < len(rows) and rows[k + 1] == rows[j]:
                k += 1
            for a, b in rows[j]:
                cladding(piece, us[a:b + 1], zs[j:k + 2], 0,
                         lambda i, jj, a=a, j=j: colour_of(us[a + i], us[a + i + 1], zs[j + jj], zs[j + jj + 1]))
            j = k + 1
        for u0, u1, z0, z1 in holes:
            d = depth
            for quad in ([(u0, 0, z0), (u0, d, z0), (u0, d, z1), (u0, 0, z1)],
                         [(u1, 0, z0), (u1, 0, z1), (u1, d, z1), (u1, d, z0)],
                         [(u0, 0, z1), (u0, d, z1), (u1, d, z1), (u1, 0, z1)],
                         [(u0, 0, z0), (u1, 0, z0), (u1, d, z0), (u0, d, z0)]):
                piece.add(quad, [(0, 1, 2, 3)], REVEAL)

    placed(piece, place, build)


def facade(piece, left, right, zs, windows, colour_of, medium, *, pitch=.9):
    """Street wall skin on FACADE from x left to right over the rows zs; windows (x0, x1, z0, z1) stay open."""
    us = seams(left, right, pitch, [x for w in windows for x in w[:2]], medium)
    clad(piece, us, zs, lambda u, v, z: (u, FACADE + v, z), colour_of, windows)


def sash(piece, window, panes, tint, medium, *, curtain=None, frame="474b51", depth=.2):
    """Lit sash closing a `facade` hole at the back of its reveal: panes split by mullions, all one flush grid,
    and a sill under it. window = (x0, x1, z0, z1); curtain tints the outer panes."""
    x0, x1, z0, z1 = window
    y, bar = FACADE + depth, .04
    xs, zs = [x0, x1], [z0, z1]
    if not medium:
        step = (x1 - x0) / panes
        xs = [x0, x0 + bar] + [x0 + k * step + d for k in range(1, panes) for d in (-bar / 2, bar / 2)] + [x1 - bar, x1]
        zs = [z0, z0 + bar * 1.5, z1 - bar, z1]

    def colour(i, j):
        if len(xs) > 2 and (i % 2 == 0 or j != 1):
            return frame
        outer = i in (1, len(xs) - 3) and curtain
        return (curtain if outer else tint), 1

    cladding(piece, xs, zs, y, colour)
    if not medium:
        piece.box(((x0 + x1) / 2, FACADE - .055, z0 - .03), (x1 - x0 + .14, .11, .06), "8a8d94")


def bend(path):
    """place() that lays a skin's u axis along a plan polyline, its face (-v) turned to the right of travel.
    Returns (place, length)."""
    lengths = [0]
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        lengths.append(lengths[-1] + hypot(x1 - x0, y1 - y0))

    def place(u, v, z):
        k = min(max(i for i in range(len(path) - 1) if lengths[i] <= u + 1e-9), len(path) - 2)
        (x0, y0), (x1, y1) = path[k], path[k + 1]
        span = lengths[k + 1] - lengths[k]
        t = (u - lengths[k]) / span
        tx, ty = (x1 - x0) / span, (y1 - y0) / span
        return (x0 + (x1 - x0) * t - ty * v, y0 + (y1 - y0) * t + tx * v, z)

    return place, lengths


def _offset(path, distance):
    """The path moved `distance` to the right of travel, mitred at every bend."""
    normals = []
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        length = hypot(x1 - x0, y1 - y0)
        normals.append(((y1 - y0) / length, -(x1 - x0) / length))
    out = []
    for i, (x, y) in enumerate(path):
        a, b = normals[max(i - 1, 0)], normals[min(i, len(normals) - 1)]
        nx, ny = a[0] + b[0], a[1] + b[1]
        scale = distance * 2 / (nx * nx + ny * ny)
        out.append((x + nx * scale, y + ny * scale))
    return out


def band(piece, path, offset, bottom, top, colour):
    """Slab between a plan path (against a wall) and the path moved `offset` out: top, soffit, edge and ends.
    Returns the outer path."""
    outer = _offset(path, offset)
    n = len(path)
    vertices = [(x, y, z) for z in (bottom, top) for x, y in path + outer]
    lo, hi = 0, 2 * n
    faces = [(lo, lo + n, hi + n, hi), (lo + n - 1, hi + n - 1, hi + 2 * n - 1, lo + 2 * n - 1)]
    for i in range(n - 1):
        faces.append((hi + i, hi + n + i, hi + n + i + 1, hi + i + 1))  # top
        faces.append((lo + i, lo + i + 1, lo + n + i + 1, lo + n + i))  # soffit
        faces.append((lo + n + i, lo + n + i + 1, hi + n + i + 1, hi + n + i))  # outer edge
    piece.add(vertices, faces, colour)
    return outer


def awning(piece, left, right, edge, top, colours, *, front=-3.28, back=-2.34, lip=None, drop=0,
           letter=None, text="", ink="", brackets=True):
    """Sloped awning from its front edge (y front, z edge) up to the wall (y back, z top). colours cycle across
    its strips; lettering fills 82% of its height a few centimetres off the skin."""
    def slope(z):
        return front + (z - edge) * (back - front) / (top - edge)

    count = len(colours)
    us = [left + i * (right - left) / count for i in range(count)] + [right]
    clad(piece, us, [edge, top], lambda u, v, z: (u, slope(z) + v, z),
         lambda a, b, z0, z1: colours[us.index(a)])
    thick, rim = .07, lip or colours[0]
    piece.add([(left, front, edge - thick), (left, back, top - thick), (right, back, top - thick),
               (right, front, edge - thick)], [(0, 1, 2, 3)], colours[0])
    piece.add([(left, front, edge - thick - drop), (right, front, edge - thick - drop), (right, front, edge),
               (left, front, edge)], [(0, 1, 2, 3)], rim)
    for x, order in ((left, (0, 1, 2, 3)), (right, (3, 2, 1, 0))):
        piece.add([(x, back, top - thick), (x, front, edge - thick - drop), (x, front, edge), (x, back, top)],
                  [order], rim)
    if drop:
        piece.add([(left, front + .02, edge - thick - drop), (left, front + .02, edge - thick),
                   (right, front + .02, edge - thick), (right, front + .02, edge - thick - drop)],
                  [(0, 1, 2, 3)], rim)
    if text:
        placed(piece, lambda x, _, z: (x, slope(z) - .035, z),
               lambda: letter(text, (left + right) / 2, 0, (edge + top) / 2, (right - left) * .62,
                              (top - edge) * .82, ink, 1))
    for x in (left + .19, right - .19) if brackets else ():
        piece.beam((x, front + .10, edge - .065), (x, back + .035, edge - .30), .066, STEEL)


def plan_slab(piece, outline, bottom, top, colour):
    n = len(outline)
    vertices = [(x, y, bottom) for x, y in outline] + [(x, y, top) for x, y in outline]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    piece.add(vertices, faces, colour, convex=True)


def rail(piece, path, z, medium, *, height=.7, spacing=.24, colour=STEEL):
    """Railing along a plan path: one top rail, flat two-sided balusters and an end post at each end. Medium draws
    each run as one two-sided mesh panel under a flat top strip."""
    if medium:
        for (x0, y0), (x1, y1) in zip(path, path[1:]):
            length = hypot(x1 - x0, y1 - y0)
            nx, ny = (y0 - y1) / length * .025, (x1 - x0) / length * .025
            top = z + height
            piece.add([(x0 - nx, y0 - ny, top), (x1 - nx, y1 - ny, top), (x1 + nx, y1 + ny, top),
                       (x0 + nx, y0 + ny, top)], [(0, 1, 2, 3)], colour)
            piece.add([(x0, y0, z), (x1, y1, z), (x1, y1, top), (x0, y0, top)], [(0, 1, 2, 3), (3, 2, 1, 0)],
                      "6a6e77")  # reads as a solid parapet at Medium range
        return
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        piece.beam((x0, y0, z + height), (x1, y1, z + height), .05, colour, caps=False)
        length = hypot(x1 - x0, y1 - y0)
        count = max(1, round(length / spacing))
        tx, ty = (x1 - x0) / length, (y1 - y0) / length
        w = .013
        for k in range(count):
            t = (k + .5) / count
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            piece.add([(x - tx * w, y - ty * w, z), (x + tx * w, y + ty * w, z),
                       (x + tx * w, y + ty * w, z + height), (x - tx * w, y - ty * w, z + height)],
                      [(0, 1, 2, 3), (3, 2, 1, 0)], colour)
    for x, y in (path[0], path[-1]):
        piece.box((x, y, z + height / 2), (.05, .05, height), colour, caps=False)
