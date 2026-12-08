"""Shared mesh helpers for the TOK-BUS-01 builder modules (integration owner). Coordinates are three.js car space."""
import math
import os

import bpy
from mathutils import Matrix

from roadster_geom import cylinder, extrude, loft, merge, part  # noqa: F401  (re-exported for the modules)
from bus_dims import BAND_HI, BAND_LO, DESTINATION, HALF_W


def box(x0, x1, y0, y1, z0, z1):
    return extrude([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, z1 - z0))


def rounded(half_w, y0, y1, r_top, r_bottom, n=4):
    """Cross-section ring in the x-y plane: a rectangle with rounded roof corners and tucked-under sills."""
    ring = []
    for cx, cy, r, a0 in ((half_w - r_top, y1 - r_top, r_top, 0), (-(half_w - r_top), y1 - r_top, r_top, 90),
                          (-(half_w - r_bottom), y0 + r_bottom, r_bottom, 180), (half_w - r_bottom, y0 + r_bottom, r_bottom, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            ring.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return ring


def hull(stations):
    """stations: (z, half width, y0, y1, top radius, bottom radius). A closed loft."""
    return loft([[(x, y, z) for x, y in rounded(w, y0, y1, rt, rb)] for z, w, y0, y1, rt, rb in stations], close=True)


def hull_n(stations, n):
    """hull() with n segments per rounded corner (hull uses 4): body owner, to spend the SHELL budget on the wheels."""
    return loft([[(x, y, z) for x, y in rounded(w, y0, y1, rt, rb, n)] for z, w, y0, y1, rt, rb in stations], close=True)


def side_panel(side, outline, proud):
    """A thin panel on one flank from a (z, y) outline; `proud` is how far it stands off the shell."""
    x = side * (HALF_W - 0.004)
    return extrude([(x, y, z) for z, y in outline], (side * (proud + 0.004), 0, 0))


def cut(target, c, cutters, material):
    """Boolean difference (EXACT), so an arch or a door opening is one clean edge on an uncreased panel."""
    cutter = part("cutter", c, *merge(*cutters), material)
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    with bpy.context.temp_override(object=target, active_object=target):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(mesh)


def destination(name, c, material, centre, height, facing_front):
    """The LED destination text as a mesh, glyph outlines from Blender's bundled Noto Sans CJK (SIL OFL)."""
    curve = bpy.data.curves.new(name + "_text", "FONT")
    font = os.path.join(bpy.utils.system_resource("DATAFILES"), "fonts", "Noto Sans CJK Regular.woff2")
    curve.font = bpy.data.fonts.load(font)
    curve.body, curve.size, curve.resolution_u = DESTINATION, height, 2
    curve.align_x, curve.align_y, curve.fill_mode = "CENTER", "CENTER", "FRONT"
    curve.offset = 0.012 * height     # LED strokes read bolder than the regular weight
    curve.space_character = 1.12
    text = bpy.data.objects.new(name + "_text", curve)
    c.objects.link(text)
    mesh = bpy.data.meshes.new_from_object(text.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(text)
    bpy.data.curves.remove(curve)
    # The font's em box is not the glyph box: fit the measured glyph height, centred on the display.
    xs, ys = [v.co.x for v in mesh.vertices], [v.co.y for v in mesh.vertices]
    fit = height / (max(ys) - min(ys))
    mesh.transform(Matrix.Scale(fit, 4) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, 0)))
    x, y, z = centre
    # Read left to right by a viewer facing the display: from ahead of the bus (Blender +Y) or from behind it.
    turn = Matrix.Rotation(math.pi if facing_front else 0.0, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
    mesh.transform(Matrix.Translation((x, -z, y)) @ turn)
    mesh.name = name
    mesh.materials.append(material)
    ob = bpy.data.objects.new(name, mesh)
    c.objects.link(ob)
    return ob


def _offset(path, t):
    """Offset an open (x, z) plan path by t along its normals, pointing away from the bus centre."""
    out = []
    for i, (x, z) in enumerate(path):
        (xa, za), (xb, zb) = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        nx, nz = zb - za, -(xb - xa)
        n = math.hypot(nx, nz)
        nx, nz = nx / n, nz / n
        if nx * x + nz * z < 0:
            nx, nz = -nx, -nz
        out.append((x + nx * t, z + nz * t))
    return out


def wrap(path, y0, y1, t):
    """A skin panel t thick on the hull's plan outline `path` [(x, z)], from y0 to y1: livery and trim that turn a
    rounded corner (front mask, rear band, bumpers). Use plan_corner() for the path."""
    outer, inner = _offset(path, t), _offset(path, -0.004)
    return extrude([(x, y0, z) for x, z in outer + inner[::-1]], (0, y1 - y0, 0))


def plan_corner(stations, x_end, z_side, both=True):
    """Plan path [(x, z)] round one end of the hull, from x_end on the end face back along the +X flank to z_side;
    stations are hull() stations ordered from the end face inward. both=True adds the mirror image (left to right)."""
    half = [(w, z) for z, w, *_ in stations]
    half = [(x_end, half[0][1])] + half + [(half[-1][0], z_side)]
    if not both:
        return half
    left = [(-x, z) for x, z in reversed(half)]
    return (left[:-1] if x_end == 0 else left) + half


def strip_profile(x0, x1, pts, t, centre=(0.0, 1.5)):
    """A trim strip t thick following a side-profile polyline pts [(z, y)] of the hull (header over the roof round)."""
    outer, inner = [], []
    for i, (z, y) in enumerate(pts):
        (za, ya), (zb, yb) = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        nz, ny = yb - ya, -(zb - za)
        n = math.hypot(nz, ny)
        nz, ny = nz / n, ny / n
        if nz * (z - centre[0]) + ny * (y - centre[1]) < 0:
            nz, ny = -nz, -ny
        outer.append((z + nz * t, y + ny * t))
        inner.append((z - nz * 0.004, y - ny * 0.004))
    return extrude([(x0, y, z) for z, y in outer + inner[::-1]], (x1 - x0, 0, 0))


def swoosh(z_tip, z_end):
    """Livery band outline (z, y): a tip behind the front wheel sweeping up into the band that runs to z_end."""
    rise = [(0.0, 0.0), (0.25, 0.30), (0.50, 0.59), (0.75, 0.80), (1.05, 0.96), (1.40, 1.0)]
    top = [(z_tip + dz, BAND_LO + (BAND_HI - BAND_LO) * t) for dz, t in rise]
    return top + [(z_end, BAND_HI), (z_end, BAND_LO)]


