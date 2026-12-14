"""Builds assets-src/cars/riftfin-t2/riftfin-t2.blend, the game master, from the Tripo-generated source
riftfin-t2-tripo.blend in this folder (no downloads, no random seed, no personal paths).

Run from the repo root:
  "$BLENDER_BIN" --background --factory-startup --python assets-src/cars/riftfin-t2/build.py

The master is a Tripo reference sheet: ten clusters on one mesh and one 4K atlas. This script ships cluster 7 (the
closed-door car); the wheel is modelled here from reference 07:
  1. cut the car out of the sheet, rotate it upright (R: PCA yaw and the tyre-contact plane, measured once on the
     sheet), straighten its residual yaw from its own body centreline, and scale it to the Roadster's width, roof and
     length (src/car-display-size.ts then fits it with a scale of about 1);
  2. keep the scan's clean +X half and mirror it, voxel-remesh the result into one closed shell, Taubin-smooth the
     scan's wrinkles, restyle it toward the reference (matte-gray/01-07), cut the wheel arches from the smooth body and
     decimate one half only, so left and right are the same triangles;
  3. fold the centre crease on the final vertices and cut the details as real geometry on clean edges: slit lamps,
     the intake slot, tail-light slots and the sill line follow the body's own face; the canopy is one teardrop pane
     laid on a smooth dome with the dome's normals;
  4. hang one shared modelled wheel (hex centre lock, chevron tread) on the contract pivots, each on a static
     `<wheel>_axle` offset to its arch (as Crimson GT);
  5. model the two rear nozzles either side of the keel, the four underbody lift nozzles at the contract LIFT_PORTS
     and their fans; the wing nodes ship empty (this car has no wing);
  6. Garage doors (door-fit.json, shared with src/roadster-door-aperture.ts): the body mesh is split by material into
     three SIBLING root meshes, `body` (paint), `body_trim` and `glass_canopy` (a parent's mesh would be wrapped in an
     unnamed child by the meshopt quantize, and the door contract needs `body` to be a Mesh), and `door_handle_l/r` carry
     each side's shut lines (front, rear, sill, 3 mm proud, sampled from the paint's own skin) and a flush pull. The
     leaf itself is cut at runtime by the planes in door-fit.json (src/roadster-doors.ts), so those planes and this
     script's LEAF_Z/PULL must agree; tests/riftfin-t2-doors.test.js pins the trim inside its leaf and the swept clearance.
     There are no mirrors on this body, so nothing hangs on the door but the skin, glass and pull.
No texture ships: every finish is a flat material. Mesh, node and material helpers are the Roadster's.
"""
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "roadster2", "build")]

from roadster_geom import cylinder, loft, merge, node, part  # noqa: E402
from roadster_materials import make_materials  # noqa: E402
from roadster_parts import LIFT_PORTS, RAM_BASE_Y, RAM_BASE_Z, WHEEL_Y, WHEELS, WING_POS, ram_rest_pose  # noqa: E402

CAR_BOX = ((0.172, -0.045, 0.640), (0.485, 0.151, 0.748))     # sheet units: cluster 7, grown by 5 mm
R = np.array([[-0.971902, 0.23199, 0.03983], [-0.235383, -0.957236, -0.168208], [-0.000896, -0.172858, 0.984946]])
WIDTH, ROOF, LENGTH = 2.442, 1.34, 5.095                       # procedural Roadster bounds (car-display-size.ts)

TYRE_R, WHEEL_X = .46, 1.03     # the wheel is .29 wide: faces at 1.175 and .885, clear of the lift nozzles (.79 + .08)
HUB_Z = {"f": 1.49, "r": -1.62}                                 # Blender y of the arches' centres (game z = -y)
BODY_TRIS = 15000
VOXEL = .02               # voxel remesh size (m): closes the mirrored scan into one shell
WELL_R = .50              # wheel-well radius about the hub: the scan tyre (.47-.48) plus a lip gap
FLOOR = .12               # the underside never sinks below this when the arches drop onto the hubs
SHARP_DEG = 40            # shading split: cut edges and arch lips are sharp, the body's own folds stay smooth
NOZZLE_X, NOZZLE_Y, NOZZLE_Z = .48, .56, 2.40                 # rear nozzle mouths (game frame), either side of the keel

# name: (base colour rgb linear, metallic, roughness, extra). Matte gray is the factory paint (src/appearance.ts).
MATERIALS = {
    "riftfin_paint": ((0.084376, 0.095307, 0.114435), 0.08, 0.82, {}),  # matte-gray #52575f, linear
    "riftfin_trim": ((0.012, 0.013, 0.015), 0.0, 0.55, {}),         # satin black: intakes, lamp slots, arches
    "riftfin_nozzle": ((0.30, 0.30, 0.32), 0.90, 0.26, {}),
    "riftfin_throat": ((0.012, 0.013, 0.015), 0.30, 0.45, {}),
    "riftfin_fan": ((0.165, 0.219, 0.254), 0.65, 0.45, {}),
    # The reference (matte-gray/) has smoked glass, metal rims and black rubber; the owner chose gloss rims (2026-12-11).
    "riftfin_glass": ((0.004, 0.004, 0.005), 0.0, 0.14, {}),      # near-black, lightly glossy: no mirror strip
    "riftfin_rim": ((0.80, 0.81, 0.83), 1.0, 0.08, {}),           # polished aluminium: full metal, gloss
    "riftfin_tyre": ((0.018, 0.018, 0.019), 0.0, 0.82, {}),
}
MATERIALS["riftfin_shutline"] = (tuple(.78 * value for value in MATERIALS["riftfin_paint"][0]), .08, .82, {})
# Taubin (lambda/mu) smoothing irons out the scan's wrinkles without shrinking the body (a plain Laplacian shrinks it).
TAUBIN = (.5, -.53)
SMOOTH_ITER = 120


def extract(src, lo, hi, name):
    """A copy of the sheet mesh holding only the vertices inside the box, welded across its UV seams."""
    me = src.copy(); me.name = name
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    inside = np.all((co >= lo) & (co <= hi), axis=1)
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not inside[v.index]], context="VERTS")
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bm.to_mesh(me); bm.free()
    return me


def coords(me):
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def set_coords(me, co):
    me.vertices.foreach_set("co", np.ascontiguousarray(co, dtype=np.float64).ravel()); me.update()


def car_to_game(me):
    """Sheet -> Blender game frame (X right, Y forward, Z up, ground 0) at the Roadster's width, roof and length."""
    p = coords(me) @ R.T
    lo, hi = p.min(0), p.max(0); c = (lo + hi) / 2; L, W, H = hi - lo
    k = math.sqrt(ROOF * LENGTH / (H * L))
    g = np.c_[(p[:, 1] - c[1]) * WIDTH / W, -(p[:, 0] - c[0]) * k, (p[:, 2] - lo[2]) * k]
    ys, cs = [], []                                                 # residual yaw: fit the body centreline
    for y0 in np.arange(-1.8, 1.81, .2):
        for z0, z1 in ((.25, .45), (.6, .8)):
            s = g[(np.abs(g[:, 1] - y0) < .05) & (g[:, 2] > z0) & (g[:, 2] < z1), 0]
            ys.append(y0); cs.append((s.max() + s.min()) / 2)
    th = math.atan(np.polyfit(ys, cs, 1)[0])
    x = g[:, 0] * math.cos(th) - g[:, 1] * math.sin(th); y = g[:, 0] * math.sin(th) + g[:, 1] * math.cos(th)
    x -= (x.max() + x.min()) / 2; y -= (y.max() + y.min()) / 2; x *= WIDTH / (x.max() - x.min())
    set_coords(me, np.c_[x, y, g[:, 2]])
    return math.degrees(th)


def smooth(ob, iterations):
    """Taubin smoothing over the mesh edges (uniform weights)."""
    me = ob.data; co = coords(me); n = len(co); floor = co[:, 2].min()
    e = np.empty(len(me.edges) * 2, dtype=np.int64); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
    a, b = np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]]
    deg = np.maximum(np.bincount(a, minlength=n), 1)[:, None]
    for _ in range(iterations):
        for f in TAUBIN:
            avg = np.stack([np.bincount(a, weights=co[b, k], minlength=n) for k in range(3)], 1) / deg
            co += f * (avg - co)
    co[:, 2] = np.maximum(co[:, 2], max(floor, .001))   # inflate must not sink the floor; 1 mm survives GLB quantization
    set_coords(me, co)


def decimate(ob, tris):
    ob.data.calc_loop_triangles(); have = len(ob.data.loop_triangles)
    modify(ob, "DECIMATE", ratio=min(1.0, tris / have), use_collapse_triangulate=True)
    ob.data.calc_loop_triangles()
    return have, len(ob.data.loop_triangles)


def modify(ob, kind, **props):
    """Add one modifier and apply it."""
    mod = ob.modifiers.new(kind, kind)
    for key, value in props.items():
        setattr(mod, key, value)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)


def halve(me):
    """Keep the +X half, its cut edge exactly on x = 0."""
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    for v in bm.verts:
        if abs(v.co.x) < 1e-5:
            v.co.x = 0
    bm.to_mesh(me); bm.free(); me.update()


def mirror_half(me):
    """Keep the +X half (the scan's clean side: both slit lamps, the fin, the scallop) and mirror it across x = 0."""
    halve(me)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis="X", merge_dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free(); me.update()


def keep_largest(me, share=1.0):
    """Drop every shell smaller than `share` of the largest (the voxel remesh also skins cavities inside the scan)."""
    bm = bmesh.new(); bm.from_mesh(me); seen, best, islands = set(), [], []
    for start in bm.verts:
        if start in seen:
            continue
        island, stack = [start], [start]; seen.add(start)
        while stack:
            for e in stack.pop().link_edges:
                for v in e.verts:
                    if v not in seen:
                        seen.add(v); island.append(v); stack.append(v)
        best = max(best, island, key=len); islands.append(island)
    keep = {v for island in islands if len(island) >= share * len(best) for v in island}
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context="VERTS")
    bm.to_mesh(me); bm.free(); me.update()


def cutter(ob, name, parts, index):
    """A closed cutter object from (verts, faces) parts, with the body's own material slots; every face in slot `index`."""
    verts, faces = [], []
    for v, f in parts:
        faces += [tuple(i + len(verts) for i in face) for face in f]; verts += v
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    for mat in ob.data.materials:
        me.materials.append(mat)
    me.polygons.foreach_set("material_index", [index] * len(me.polygons))
    tool = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(tool)
    return tool


def prism(ring, offset):
    """Closed prism: the ring of points and its copy moved by `offset`."""
    n = len(ring); o = np.array(offset)
    verts = [tuple(p) for p in ring] + [tuple(np.array(p) + o) for p in ring]
    return verts, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]


def disc(y, z, r, x0, x1, n=64):
    """Cylinder along X (a wheel well)."""
    return prism([(x0, y + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)], (x1 - x0, 0, 0))


def boolean(ob, tool, operation="DIFFERENCE", keep=False):
    modify(ob, "BOOLEAN", operation=operation, object=tool, solver="EXACT", material_mode="INDEX")
    if not keep:
        bpy.data.objects.remove(tool)


def slice_faces(ob, tool, index):
    """Give the body faces inside the cutter material slot `index` on a clean cut edge (no face added or moved)."""
    me = ob.data; cap = len(me.materials); spare = bpy.data.materials.new("cut")   # the cutter's own faces land in a spare slot
    me.materials.append(spare); tool.data.materials.append(spare)
    tool.data.polygons.foreach_set("material_index", [cap] * len(tool.data.polygons))
    inner = ob.copy(); inner.data = me.copy(); bpy.context.scene.collection.objects.link(inner)
    boolean(inner, tool, "INTERSECT", keep=True); boolean(ob, tool)
    inner.data.polygons.foreach_set("material_index", [cap if p.material_index == cap else index for p in inner.data.polygons])
    bm = bmesh.new(); bm.from_mesh(me); bm.from_mesh(inner.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == cap], context="FACES")
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=2e-5)
    bm.to_mesh(me); bm.free(); me.materials.pop(index=cap); me.update()
    data = inner.data; bpy.data.objects.remove(inner); bpy.data.meshes.remove(data); bpy.data.materials.remove(spare)


def wells(r, x0=.78):
    """One cylinder per wheel, from inside the tyre's inner face out past the body side."""
    return [disc(HUB_Z[name[6]], TYRE_R, r, math.copysign(x0, x), math.copysign(1.6, x)) for name, (x, _) in WHEELS.items()]


def normals(me):
    me.update(); n = np.empty(len(me.vertices) * 3); me.vertex_normals.foreach_get("vector", n)
    return n.reshape(-1, 3)


def window(a, r, op, pad):
    """Square (2r+1) running max or min of a 2D field."""
    for axis in (0, 1):
        p = np.pad(a, [(r, r) if k == axis else (0, 0) for k in (0, 1)], constant_values=pad)
        a = op.reduce([np.take(p, range(k, k + a.shape[axis]), axis=axis) for k in range(2 * r + 1)])
    return a


def blur(a, sigma):
    k = np.exp(-.5 * (np.arange(-3 * sigma, 3 * sigma + 1) / sigma) ** 2); k /= k.sum()
    for axis in (0, 1):
        a = np.apply_along_axis(lambda row: np.convolve(row, k, mode="same"), axis, a)
    return a


def sample(a, fu, fv):
    """Bilinear sample of a 2D field at fractional cell coordinates."""
    i0, j0 = np.floor(fu).astype(int), np.floor(fv).astype(int); a0, b0 = fu - i0, fv - j0
    return a[i0, j0] * (1 - a0) * (1 - b0) + a[i0 + 1, j0] * a0 * (1 - b0) + a[i0, j0 + 1] * (1 - a0) * b0 + a[i0 + 1, j0 + 1] * a0 * b0


def iron(me, axis, sign, close, sigma, cell=.02, reach=.1):
    """Press one side of the shell flat of scan noise: the surface seen along `axis` becomes a depth field, closed
    (grooves and dents narrower than 2 x close cells fill up; convex forms keep their shape) and blurred, and the
    vertices facing that way move onto it. Folds wider than the window, the fins and the scallop stay."""
    co = coords(me); n = normals(me); u, v = [k for k in (0, 1, 2) if k != axis]
    d = sign * co[:, axis]; lo = co.min(0) - 10 * cell
    iu, iv = ((co[:, u] - lo[u]) / cell).astype(int), ((co[:, v] - lo[v]) / cell).astype(int)
    field = np.full((iu.max() + 12, iv.max() + 12), -np.inf); np.maximum.at(field, (iu, iv), d)
    outer = d > field[iu, iv] - reach                              # the far side of the shell is left alone
    closed = window(window(field, close, np.maximum, -np.inf), close, np.minimum, np.inf)
    mask = np.isfinite(closed).astype(float)
    flat = blur(np.where(mask > 0, closed, 0), sigma) / np.maximum(blur(mask, sigma), 1e-9)
    fu, fv = (co[:, u] - lo[u]) / cell - .5, (co[:, v] - lo[v]) / cell - .5      # bilinear at cell centres
    i0, j0 = np.floor(fu).astype(int), np.floor(fv).astype(int)
    target = sample(flat, fu, fv)
    seen = (mask[i0, j0] * mask[i0 + 1, j0] * mask[i0, j0 + 1] * mask[i0 + 1, j0 + 1]) > 0
    w = np.clip((sign * n[:, axis] - .3) / .4, 0, 1); w = w * w * (3 - 2 * w)
    move = np.where(outer & seen & (np.abs(target - d) < reach), w * (target - d), 0)
    co[:, axis] += sign * move
    set_coords(me, co)


# Scan arch centres on its +X side (Blender y, z; measured on 600 px/m grid renders) -> the hubs.
SCAN_ARCH = {"f": (1.55, .533), "r": (-1.608, .467)}
KEEL_W = .08              # centre crease half-width (m)
# Crease height by Blender y, tail to nose (reference 01, 02, 04): a raised spine behind the glass, none across the
# windscreen, a sharp bonnet crease down to the nose.
KEEL_Y, KEEL_H = (-2.5, -1.2, .2, 1.55, 1.85, 2.5), (.07, .05, 0, 0, .04, .05)
# Plan half-width factor toward the tail (reference 04). It starts behind the rear tyre (y -2.08): further forward the
# body would close inside the wheels.
TAPER_Y, TAPER = (-2.5, -2.2, -1.95), (.8, .9, 1)
SCALLOP = (-.05, .9, .5, .16, .06)   # flank pocket behind the front wheel: y, half-length, z, half-height, added depth (03)


def restyle(me):
    """Vertex warps from the scan's shape toward the reference (matte-gray/01-07); all symmetric in x."""
    co = coords(me); end = np.abs(co[:, 1]).max() + .01
    (yf, zf), (yr, zr) = SCAN_ARCH["f"], SCAN_ARCH["r"]
    y = co[:, 1]
    drop = np.interp(y, [yr, yf], [zr - TYRE_R, zf - TYRE_R]) * np.clip((1.15 - co[:, 2]) / .5, 0, 1)   # arches down onto the hubs
    co[:, 1] = np.interp(y, [-end, yr, yf, end], [-end, HUB_Z["r"], HUB_Z["f"], end])
    co[:, 2] = np.maximum(co[:, 2] - drop, np.where(co[:, 2] < .3, np.minimum(co[:, 2], FLOOR), 0))
    set_coords(me, co)
    iron(me, 2, 1, close=5, sigma=2)                                # top: canopy straps, bonnet and deck wrinkles
    iron(me, 1, 1, close=3, sigma=1.5)                              # nose: the scan's mushy slits (recut cleanly later)
    iron(me, 1, -1, close=3, sigma=1.5)                             # tail
    for side in (1, -1):
        iron(me, 0, side, close=2, sigma=1.5)                       # flanks: the scallop (25 cm tall) is wider than the window
    co = coords(me); n = normals(me)
    yc, a, zc, b, depth = SCALLOP
    t = np.clip((1 - ((co[:, 1] - yc) / a) ** 4 - ((co[:, 2] - zc) / b) ** 4) / .6, 0, 1)   # superellipse, soft rim
    co[:, 0] -= np.sign(co[:, 0]) * depth * t * t * (3 - 2 * t) * (np.abs(n[:, 0]) > .3) * (np.abs(co[:, 0]) > .7)
    co[:, 0] *= np.interp(co[:, 1], TAPER_Y, TAPER)
    set_coords(me, co)


def crease(me):
    """Centre crease on the final vertices: the body is cut on x = 0, so the ridge is one clean edge loop (folded on the
    dense mesh it was rounded off by the remesh and the decimation)."""
    co = coords(me); n = normals(me); n[:, 0] = 0
    h = np.interp(co[:, 1], KEEL_Y, KEEL_H) * np.clip(1 - np.abs(co[:, 0]) / KEEL_W, 0, 1)
    co += n * (h * np.clip(np.maximum(n[:, 2], np.abs(n[:, 1])), 0, 1) * (co[:, 2] > .3))[:, None]
    set_coords(me, co)


# Canopy seen from above (reference 04): a teardrop, round at the windscreen and pointed at the tail, one pane across
# the centre; behind SPINE_Y the body's spine splits it, widening to SPINE at the tail.
CANOPY_FRONT, CANOPY_MID, CANOPY_REAR, CANOPY_W = 1.5, .35, -1.5, .66
SPINE_Y, SPINE = .2, .09
CANOPY_Z = .88            # the glass never runs lower than this
ROUND, BLADE, TAIL, BOX = ((0, .08, .92, 1), (.3, 1, 1, .3)), ((0, .5, 1), (1, .9, .15)), ((0, .6, .94, 1), (.3, 1, 1, .35)), ((0, 1), (1, 1))
# Dark slits: (end, axis, from, to, z, height, depth, shape). axis 1 runs in x across the nose (end 1) or the tail
# (end -1); axis 0 runs in y along the flank. shape: height factor from the inner end to the outer end.
SLITS = [
    (1, 1, .62, 1.04, .605, .04, .07, ROUND),     # upper slit lamp (reference 01, 05)
    (1, 1, .62, 1.04, .525, .04, .07, ROUND),     # lower slit lamp
    (1, 1, .05, .92, .21, .07, .09, BLADE),       # one low, thin intake slot, split by the keel
    (-1, 1, .16, .95, .79, .045, .07, TAIL),      # tail light under the fin, from the keel to the corner (02, 06)
    (-1, 1, .10, .80, .20, .12, .08, BOX),        # diffuser
    (1, 0, -1.05, .92, .245, .028, .03, ROUND),   # sill line under the scallop (03, 05)
]


def canopy_ring(n=28):
    """The canopy outline (x, y), both sides, with the spine's notch from the tail."""
    ys = np.linspace(CANOPY_FRONT, CANOPY_REAR, n)[1:]
    front = np.sqrt(np.clip(1 - ((ys - CANOPY_MID) / (CANOPY_FRONT - CANOPY_MID)) ** 2, 0, 1))
    rear = 1 - np.clip((CANOPY_MID - ys) / (CANOPY_MID - CANOPY_REAR), 0, 1) ** 1.7
    half = CANOPY_W * np.where(ys > CANOPY_MID, front, rear)
    spine = SPINE * np.clip((SPINE_Y - ys) / (SPINE_Y - CANOPY_REAR), 0, 1)
    keep = half > spine + .01
    side = [(x, y) for x, y in zip(half[keep], ys[keep])] + [(x, y) for x, y in zip(spine[keep], ys[keep]) if y < SPINE_Y][::-1]
    return [(0, CANOPY_FRONT)] + side + [(0, SPINE_Y)] + [(-x, y) for x, y in side[::-1]]


def slits(me):
    """Cutter parts for SLITS, both sides. Each follows the body's own face and starts `depth` behind it: a straight
    box only grazes a curved nose or a rounded corner (item 26), which left the tail lights short and slanted."""
    tree = BVHTree.FromPolygons([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    parts = []
    for end, axis, a0, a1, z, h, depth, shape in SLITS:
        out = Vector((0, 0, 0)); out[axis] = end; rings = []
        for u in np.linspace(0, 1, 17):
            o = Vector((0, 0, z)); o[1 - axis] = a0 + (a1 - a0) * u
            hit = tree.ray_cast(o + 5 * out, -out)[0]
            if hit is None or (rings and abs(hit[axis] - rings[-1][0][axis] - end * depth) > .25):
                break                                              # ran off the body (a wheel well)
            half = h / 2 * float(np.interp(u, *shape)); back, face = hit - depth * out, hit + .5 * out
            rings.append([(back.x, back.y, z - half), (face.x, face.y, z - half), (face.x, face.y, z + half), (back.x, back.y, z + half)])
        for sx in (1, -1):
            parts.append(loft([[(sx * x, y, zz) for x, y, zz in ring] for ring in rings], True))
    return parts


def dome(me, dense, cell=.02, sigma=4):
    """Per-vertex normals for the glass (zero elsewhere), from the blurred height field of the dense body: one smooth
    dome. Decimated triangles with their own normals mirror the sky as facets."""
    co = coords(me); glass = np.zeros(len(co), dtype=bool)
    for p in me.polygons:
        if p.material_index == 2:
            glass[list(p.vertices)] = True
    lo = np.array([-1.0, -1.9]); shape = (100, 190)
    ij = np.floor((dense[:, :2] - lo) / cell).astype(int)
    ok = np.all((ij >= 0) & (ij < shape), axis=1)
    field = np.full(shape, -np.inf); np.maximum.at(field, (ij[ok, 0], ij[ok, 1]), dense[ok, 2])
    field = np.maximum(field, field[::-1])                          # the grid is centred on x = 0
    field = np.where(np.isfinite(field), field, window(field, 1, np.maximum, -np.inf))
    field = blur(np.where(np.isfinite(field), field, 0), sigma)
    gx, gy = np.gradient(field, cell)
    fu, fv = (co[glass, 0] - lo[0]) / cell - .5, (co[glass, 1] - lo[1]) / cell - .5
    n = np.zeros((len(co), 3)); g = np.c_[-sample(gx, fu, fv), -sample(gy, fu, fv), np.ones(len(fu))]
    n[glass] = g / np.linalg.norm(g, axis=1)[:, None]
    return n


def body_shell(ob, tris):
    """The scan as one clean symmetric solid at `tris` triangles: mirror the good half, voxel-remesh it into a closed
    shell, iron the wrinkles, restyle it to the reference, cut the arches (item 25: smooth body first) and decimate one
    half only, so the two sides are the same triangles mirrored. Returns the decimation counts and the glass normals."""
    me = ob.data
    mirror_half(me)
    modify(ob, "REMESH", mode="VOXEL", voxel_size=VOXEL, adaptivity=0)
    keep_largest(me)
    smooth(ob, SMOOTH_ITER)
    restyle(me)
    modify(ob, "REMESH", mode="VOXEL", voxel_size=VOXEL, adaptivity=0)   # the warps fold faces: the EXACT solver needs a clean solid
    keep_largest(me)
    smooth(ob, 12)
    dense = coords(me).copy()
    boolean(ob, cutter(ob, "wells", wells(WELL_R - .02), 1))            # rough: only keeps the scan tyres out of the budget
    halve(me)
    stats = decimate(ob, tris // 2)
    mirror_half(me)
    crease(me)
    boolean(ob, cutter(ob, "wells", wells(WELL_R), 1))                  # the clean arch lip
    boolean(ob, cutter(ob, "slits", slits(me), 1))
    slice_faces(ob, cutter(ob, "glass", [prism([(x, y, CANOPY_Z) for x, y in canopy_ring()], (0, 0, 1))], 2), 2)
    return stats, dome(me, dense)


TREAD, TREAD_DEPTH, TREAD_LEAD = 30, .012, .2  # chevrons round the tyre, groove depth (m), the shoulders' lag (rad)
# Wheel face (x, r), hub cap on +X: the barrel, a 45-degree chamfered lip standing 6 mm proud of the face, a 1 cm groove
# inside it, then the flat face to the hub. The chamfers are what catch the reflection on a metal rim (reference 07).
RIM = [(-.13, .06), (-.13, .352), (.114, .352), (.122, .344), (.122, .338), (.112, .328), (.106, .326), (.11, .32), (.116, .316), (.116, .06)]
BEVEL = .012   # the windows' bright 45-degree bevel, measured on the face, before the dark through-cut


def revolve(profile, n):
    """Closed solid of revolution about X from (x, r) pairs; the first and last rings are capped."""
    m = len(profile)
    verts = [(x, r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n) for x, r in profile]
    faces = [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
    return verts, faces + [tuple(i * m for i in range(n)), tuple(i * m + m - 1 for i in range(n))]


def grow(poly, d):
    """A convex 2D polygon with every edge moved out by d (corners re-intersected)."""
    p = np.array(poly); c = p.mean(0); out = []
    for i in range(len(p)):
        ns = []
        for a, b in ((p[i - 1], p[i]), (p[i], p[(i + 1) % len(p)])):
            n = np.array((b[1] - a[1], a[0] - b[0])); n /= np.linalg.norm(n)
            ns.append(n if n @ ((a + b) / 2 - c) > 0 else -n)
        out.append(p[i] + d * (ns[0] + ns[1]) / (1 + ns[0] @ ns[1]))
    return out


def wheel_mesh(rim, tyre):
    """The wheel of reference 07, axle on X with the hub cap on +X: a flat disc inside a chamfered lip and groove, three
    trapezoid windows with a bright bevel cut right through to dark, a dark hub boss with a chamfered hex centre-lock
    nut and its hex socket, and a tyre whose rings are sheared into chevrons so the tread grooves run along the mesh.
    The scan's wheel was a blob; nothing of it ships."""
    seed = bpy.data.meshes.new("slots"); seed.materials.append(rim); seed.materials.append(tyre)
    seed = bpy.data.objects.new("slots", seed)
    ring = lambda r, x0, x1, k: disc(0, 0, r, x0, x1, k)
    spoke = lambda a, r, w: (r * math.cos(a) - w * math.sin(a), r * math.sin(a) + w * math.cos(a))
    bevels, holes = [], []
    face = RIM[-1][0]
    for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6):     # windows: narrow at the hub, wide at the rim
        corners = [np.array(spoke(a, r, w)) for r, w in ((.15, -.045), (.15, .045), (.295, .095), (.295, -.095))]
        cut = [p + (q - p) * .018 / np.linalg.norm(q - p) for i, p in enumerate(corners) for q in (corners[i - 1], corners[(i + 1) % 4])]
        holes.append(prism([(-.1, *p) for p in cut], (.3, 0, 0)))  # chamfered corners
        lo, hi = face - BEVEL, face + .02                           # 45 degrees: grows by its own depth
        k = len(cut)
        bevels.append(([(lo, *p) for p in cut] + [(hi, *p) for p in grow(cut, hi - lo)],
                       [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]))
    wheel = cutter(seed, "riftfin_wheel", [revolve(RIM, 64)], 0)
    boolean(wheel, cutter(seed, "bevels", bevels, 0))               # the bevel keeps the rim's metal
    boolean(wheel, cutter(seed, "holes", holes, 1))                # cut faces take the rubber's black
    boolean(wheel, cutter(seed, "boss", [revolve([(.1, .02), (.1, .085), (.124, .085), (.13, .079), (.13, .02)], 32)], 1), "UNION")
    boolean(wheel, cutter(seed, "lock", [revolve([(.12, .02), (.12, .05), (.143, .05), (.15, .043), (.15, .02)], 6)], 0), "UNION")
    boolean(wheel, cutter(seed, "socket", [ring(.026, .138, .2, 6)], 1))
    profile = [(-.145, .35), (-.145, .365), (-.15, .372), (-.147, .381), (-.145, .41), (-.125, .445), (-.09, .46), (0, .46),
               (.09, .46), (.125, .445), (.145, .41), (.147, .381), (.15, .372), (.145, .365), (.145, .35)]   # rim protector bead
    m = len(profile); n = 4 * TREAD                                 # per chevron: two rows of land, two of groove
    verts = []
    for i in range(n):
        for x, r in profile:
            a = 2 * math.pi * i / n - TREAD_LEAD * min(abs(x), .09) / .09
            r -= TREAD_DEPTH * (abs(x) <= .09 and i % 4 >= 2)
            verts.append((x, r * math.cos(a), r * math.sin(a)))
    faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j) for i in range(n) for j in range(m)]
    extra = cutter(seed, "tyre", [(verts, faces)], 1)
    bm = bmesh.new(); bm.from_mesh(wheel.data); bm.from_mesh(extra.data)
    data = extra.data; bpy.data.objects.remove(extra); bpy.data.meshes.remove(data)
    me = wheel.data; bm.to_mesh(me); bm.free(); bpy.data.objects.remove(wheel)
    data = seed.data; bpy.data.objects.remove(seed); bpy.data.meshes.remove(data)
    return me


def lathe(profile, n=24):
    """Closed solid of revolution about the local Z axis (three.js car space) from (z, radius) pairs."""
    return loft([[(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)] for z, r in profile], close=True)


def rig_nodes(c, wheel_me, mats):
    """Contract pivots: wheels (static axle offsets onto the arches), empty wing nodes, lift and rear nozzles."""
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        hub = (side * WHEEL_X, TYRE_R, -HUB_Z[name[6]])
        pivot = node(name, c, pos=(x, WHEEL_Y, z))
        axle = node(name + "_axle", c, pos=(hub[0] - x, hub[1] - WHEEL_Y, hub[2] - z), parent=pivot)
        spin = node(name + "_spin", c, parent=axle)
        ob = bpy.data.objects.new(name + "_wheel", wheel_me); c.objects.link(ob)
        ob.parent = spin; ob.scale = (side, 1, 1)                 # mirrored: hub cap outboard, chevrons forward on both sides
    wing = node("wing", c, pos=WING_POS)
    blade = node("wing_blade", c, parent=wing)
    node("wing_tip_r", c, parent=blade); node("wing_tip_l", c, parent=blade, scale=(-1, 1, 1))
    rot, sy = ram_rest_pose()
    node("wing_rams", c, pos=(0, RAM_BASE_Y, RAM_BASE_Z), parent=wing, scale=(1, sy, 1), rot_x=rot)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):                     # underbody lift nozzles: the FLY jets leave here
        pivot = node("thruster_%02d" % i, c, pos=(x, .14, z))
        part("thruster_%02d_nozzle" % i, c, *cylinder((0, 0, 0), (0, .16, 0), .07, .08, 16), mats["riftfin_nozzle"], pivot)
    fans = node("lift_fans", c)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        pivot = node("lift_fan_%02d" % i, c, pos=(x, .19, z), parent=fans)
        part("lift_fan_%02d_disc" % i, c, *cylinder((0, -.01, 0), (0, .01, 0), .07, .07, 12), mats["riftfin_fan"], pivot)
    for i, x in enumerate((-NOZZLE_X, NOZZLE_X), 1):              # twin rear nozzles, one either side of the keel
        pivot = node("nozzle_rear_%02d" % i, c, pos=(x, NOZZLE_Y, NOZZLE_Z))
        part("nozzle_rear_%02d_tube" % i, c, *lathe([(-.18, .11), (-.01, .11), (0, .1), (-.01, .088), (-.06, .085)]), mats["riftfin_nozzle"], pivot)
        part("nozzle_rear_%02d_throat" % i, c, *lathe([(-.07, .086), (-.06, .086)]), mats["riftfin_throat"], pivot)


DOOR = json.load(open(os.path.join(HERE, "door-fit.json")))      # the apertures the game cuts the leaves with (src/roadster-door-aperture.ts)
SHUT_INSET, SHUT_HALF, SHUT_LIFT, SHUT_STEP = .015, .0025, .003, .01
SHUT_TOP = 1.24


def front_z(y):
    """The front shut line at height y: the lower line, or past frontBreakY the raked upper line (doorFrontZ in TS)."""
    lower = DOOR["frontZ"] + DOOR["frontSlope"] * (y - DOOR["sillY"])
    if "frontBreakY" not in DOOR:
        return lower
    y0 = DOOR["frontBreakY"]
    return max(lower, DOOR["frontZ"] + DOOR["frontSlope"] * (y0 - DOOR["sillY"]) + DOOR["frontUpperSlope"] * (y - y0))


LEAF_Z = {"front": lambda y: front_z(y) + SHUT_INSET,
          "rear": lambda y: DOOR["rearZ"] - DOOR["rearSlope"] * (y - DOOR["sillY"]) - SHUT_INSET}
PULL = (.40, .57, .79, .815)   # flush pull on the shoulder: z0, z1, y0, y1 (game frame), inside the rear shut line at that height


def skin_point(tree, side, y, z):
    """The paint flank at game (y, z), seen from outside along x, lifted off it; None where the paint is not there."""
    hit = tree.ray_cast(Vector((side * 1.6, -z, y)), Vector((-side, 0, 0)))
    if hit[0] is None or side * hit[0].x < .51 or hit[1].x * side < .08:
        return None
    p, n = hit[0] + hit[1].normalized() * SHUT_LIFT, hit[1].normalized()
    return (p.x, p.z, -p.y), (n.x, n.z, -n.y)                        # game frame


def ribbon(points):
    """A strip along a polyline of surface positions and normals."""
    verts, faces = [], []
    for i, (p, n) in enumerate(points):
        a, b = points[max(i - 1, 0)][0], points[min(i + 1, len(points) - 1)][0]
        side = np.cross(n, np.array(b) - np.array(a)); side = side / (np.linalg.norm(side) or 1)
        verts += [tuple(np.array(p) + side * SHUT_HALF), tuple(np.array(p) - side * SHUT_HALF)]
        if i:
            faces.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    return verts, faces


def door_trim(tree, side):
    """Shut lines (front, rear, sill) and a flush pull, built from rays onto the final paint so they follow the flank."""
    sill = DOOR["sillY"] + SHUT_INSET
    lines = []
    for edge in ("front", "rear"):
        line = []
        for y in np.arange(sill, SHUT_TOP, SHUT_STEP):
            hit = skin_point(tree, side, y, LEAF_Z[edge](y))
            if hit is None:
                break
            line.append(hit)
        lines.append(line)
    front, rear = LEAF_Z["front"](sill), LEAF_Z["rear"](sill)
    low = [skin_point(tree, side, sill, z) for z in np.linspace(front, rear, 1 + math.ceil((rear - front) / SHUT_STEP))]
    verts, faces = ribbon(lines[0][:0:-1] + [h for h in low if h] + lines[1][1:])
    z0, z1, y0, y1 = PULL
    ys = (y0 + y1) / 2
    grid = [[skin_point(tree, side, ys + (y - ys) * taper, z)
             for z, taper in zip(np.linspace(z0, z1, 9), (.18, .92, 1, 1, 1, 1, 1, .92, .18))]
            for y in (y0, ys, y1)]
    if all(h for row in grid for h in row):
        base = len(verts); verts += [h[0] for row in grid for h in row]
        faces += [(base + r * 9 + c, base + r * 9 + c + 1, base + (r + 1) * 9 + c + 1, base + (r + 1) * 9 + c) for r in range(2) for c in range(8)]
    return verts, faces


def door_hardware(tree, side, tag, collection, material):
    x, _, z = DOOR["pivot"]
    fixed, leaf = [], []
    for y in (.51, .74):
        pin = (side * x, y, z)
        fore = front_z(y)
        chassis_z, door_z = fore - .11, fore + .12
        chassis, _ = skin_point(tree, side, y + .035, chassis_z)
        panel, _ = skin_point(tree, side, y, door_z)
        elbow, _ = skin_point(tree, side, y, door_z - .045)
        bend = (elbow[0] - side * .028, y, door_z - .045)
        fixed.extend((
            cylinder((pin[0], y - .043, z), (pin[0], y + .043, z), .012, .012, 12),
            cylinder((pin[0], y + .035, z), chassis, .012, .004, 8),
        ))
        leaf.extend((
            cylinder((pin[0], y - .021, z), (pin[0], y + .021, z), .021, .021, 12),
            cylinder(pin, bend, .014, .013, 8),
            cylinder(bend, panel, .013, .004, 8),
        ))
    for name, brackets in (("fixed", fixed), ("leaf", leaf)):
        verts, faces = merge(*brackets)
        # Fit the outer corners of each tapered mount under the curved paint.
        for i, (vx, vy, vz) in enumerate(verts):
            surface, _ = skin_point(tree, side, vy, vz)
            verts[i] = (side * min(side * vx, side * surface[0] - .007), vy, vz)
        part(f"door_hinge_{name}_{tag}", collection, verts, faces, material)


def split_body(car, mats, glass):
    """`body` keeps the paint; the trim (`body_trim`) and the glass (`glass_canopy`) become their own meshes, so each can be cut.
    `glass`: the dome's vertex normals of `car` (zero = the mesh's own); a bmesh round trip drops custom normals, so they are re-set here."""
    car.calc_loop_triangles()
    tree = BVHTree.FromPolygons([v.co.copy() for v in car.vertices],
                               [t.vertices[:] for t in car.loop_triangles if t.material_index == 0])
    paint, extras = None, []
    for index, name, obj_name in ((0, "riftfin_paint", "body"), (1, "riftfin_trim", "body_trim"), (2, "riftfin_glass", "glass_canopy")):
        me = car.copy(); me.name = obj_name
        bm = bmesh.new(); bm.from_mesh(me)
        origin = bm.verts.layers.int.new("origin")
        for v in bm.verts:
            v[origin] = v.index
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != index], context="FACES")
        kept = [v[origin] for v in bm.verts]
        bm.to_mesh(me); bm.free()
        me.attributes.remove(me.attributes["origin"])
        me.materials.clear(); me.materials.append(mats[name])
        me.polygons.foreach_set("material_index", [0] * len(me.polygons)); me.update()
        me.normals_split_custom_set_from_vertices(glass[kept])
        if index == 0:
            paint = me
        else:
            extras.append((obj_name, me))
    return paint, extras, tree


def assemble(car, out):
    """The master from the game-frame scan body and the modelled wheel."""
    work = bpy.context.scene                                        # the master's scene: modifiers apply in its view layer
    low = bpy.data.collections.new("LOW"); work.collection.children.link(low)
    mats = make_materials(MATERIALS)
    body = bpy.data.objects.new("body", car); low.objects.link(body)
    car.materials.clear()
    for name in ("riftfin_paint", "riftfin_trim", "riftfin_glass"):
        car.materials.append(mats[name])
    car.polygons.foreach_set("material_index", [0] * len(car.polygons))
    counts, glass = body_shell(body, BODY_TRIS)
    stats = {"body": counts}
    wheel = wheel_mesh(mats["riftfin_rim"], mats["riftfin_tyre"])
    for me in (car, wheel):
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.update()
        me.set_sharp_from_angle(angle=math.radians(SHARP_DEG))
    for edge in car.edges:                                          # the crease is one sharp line wherever it is raised
        a, b = (car.vertices[i].co for i in edge.vertices)
        if abs(a.x) < 1e-4 and abs(b.x) < 1e-4 and min(a.z, b.z) > .3 and np.interp((a.y + b.y) / 2, KEEL_Y, KEEL_H) > 0:
            edge.use_edge_sharp = True
    paint, extras, tree = split_body(car, mats, glass)
    body.data = paint
    for name, me in extras:
        low.objects.link(bpy.data.objects.new(name, me))             # siblings: meshopt's quantize would wrap a parent's mesh in an unnamed child
    for tag, side in (("l", -1), ("r", 1)):
        part("door_handle_" + tag, low, *door_trim(tree, side), mats["riftfin_shutline"])
        door_hardware(tree, side, tag, low, mats["riftfin_trim"])
    rig_nodes(low, wheel, mats)

    tris = sum(len(o.data.loop_triangles) for o in low.all_objects if o.type == "MESH" and not o.data.calc_loop_triangles())
    print("RIFTFIN_SUMMARY " + json.dumps({"decimate": stats, "objects": len(low.all_objects), "triangles": tris}))
    sys.stdout.flush()
    for ob in [o for o in work.objects if o.name not in low.all_objects]:   # the sheet (and any sheet camera/light) stays behind
        bpy.data.objects.remove(ob)
    # Datablocks only, uncompressed: save_as_mainfile would also store UI state, including the saving user's home directory.
    bpy.data.libraries.write(out, {work}, compress=False)


def main():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "riftfin-t2-tripo.blend"))
    sheet = next(o for o in bpy.data.objects if o.type == "MESH")
    car = extract(sheet.data, *map(np.array, CAR_BOX), "body")
    car_to_game(car)
    assemble(car, os.path.join(HERE, "riftfin-t2.blend"))


main()
