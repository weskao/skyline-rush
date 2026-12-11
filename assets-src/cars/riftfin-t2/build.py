"""Builds assets-src/cars/riftfin-t2/riftfin-t2.blend, the game master, from the Tripo-generated source
riftfin-t2-tripo.blend in this folder (no downloads, no random seed, no personal paths).

Run from the repo root:
  "$BLENDER_BIN" --background --factory-startup --python assets-src/cars/riftfin-t2/build.py

The master is a Tripo reference sheet: ten clusters on one mesh and one 4K atlas. This script ships cluster 7 (the
closed-door car) and cluster 8 (the standalone wheel, used for all four wheels, so they spin clean):
  1. cut the car out of the sheet, rotate it upright (R: PCA yaw and the tyre-contact plane, measured once on the
     sheet), straighten its residual yaw from its own body centreline, and scale it to the Roadster's width, roof and
     length (src/car-display-size.ts then fits it with a scale of about 1);
  2. delete the scan's own tyres from the arches and hang the standalone wheel on the contract pivots, each on a
     static `<wheel>_axle` offset to its arch (as Crimson GT does);
  3. Taubin-smooth the scan's wrinkles (the rear nozzle mouths held), decimate to a Crimson-GT-like budget, smooth
     the decimation facets, and split the body into `riftfin_paint` (Garage-tinted flat colour, no normal map),
     `riftfin_glass` (smoked, inside a fixed canopy outline) and `riftfin_trim` (the scan's own maps, by the atlas
     brightness); the wheel splits into `riftfin_rim` (satin gunmetal) and `riftfin_tyre`;
  4. model the two rear nozzles either side of the keel, the four underbody lift nozzles at the contract LIFT_PORTS
     and their fans; the wing nodes ship empty (this car has no wing).
The 4K maps are downsized to the manifest's 1024 budget. Mesh, node and material helpers are the Roadster's.
"""
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "roadster2", "build")]

from roadster_geom import cylinder, loft, merge, node, part  # noqa: E402
from roadster_materials import make_materials  # noqa: E402
from roadster_parts import LIFT_PORTS, RAM_BASE_Y, RAM_BASE_Z, WHEEL_Y, WHEELS, WING_POS, ram_rest_pose  # noqa: E402

CAR_BOX = ((0.172, -0.045, 0.640), (0.485, 0.151, 0.748))     # sheet units: cluster 7, grown by 5 mm
WHEEL_BOX = ((-0.422, -0.101, 0.194), (-0.268, 0.066, 0.369))  # cluster 8, grown by 4 mm
WHEEL_PLATE_Z = 0.215     # sheet z: the wheel stands on a display plate below this
R = np.array([[-0.971902, 0.23199, 0.03983], [-0.235383, -0.957236, -0.168208], [-0.000896, -0.172858, 0.984946]])
WIDTH, ROOF, LENGTH = 2.442, 1.34, 5.095                       # procedural Roadster bounds (car-display-size.ts)

TYRE_R, WHEEL_X = .46, 1.03     # the scan wheel is .29 wide: faces at 1.17 and .89, clear of the lift nozzles (.79 + .08)
HUB_Z = {"f": 1.49, "r": -1.62}                                 # Blender y of the arches' centres (game z = -y)
# The scan's own tyres (Blender y, z, radius per wheel; it is not symmetric), measured on 600 px/m grid renders.
OLD_TYRES = {"wheel_fr": (1.55, .533, .47), "wheel_fl": (1.425, .433, .446), "wheel_rr": (-1.608, .467, .48), "wheel_rl": (-1.633, .492, .446)}
BODY_TRIS, WHEEL_TRIS = 17000, 1500
PAINT_LUMA = 0.03         # atlas luminance (linear) under which a face is trim: glass, intakes, grilles
SMOOTH_PASSES = 8         # brightness diffusion steps over the decimated mesh before the threshold
GLASS_Z = 0.95            # glass: face centre above this height, inside the canopy outline
# Canopy half-width (Blender x) per station (Blender y, + forward): the scan's glossy patch measured once on this
# build's body, smoothed and inset 5 %. A fixed outline gives a clean glass edge; the per-texel gloss is ragged.
CANOPY_Y = (-1.78, -1.6, -1.4, -1.2, -1.0, -.8, -.6, -.4, 0, .4, .8, 1.0, 1.2, 1.4, 1.6, 1.72)
CANOPY_W = np.array((0, .3, .52, .6, .67, .76, .83, .86, .85, .8, .74, .7, .6, .47, .3, 0)) * .95
NOZZLE_X, NOZZLE_Y, NOZZLE_Z = .48, .56, 2.40                 # rear nozzle mouths (game frame), either side of the keel

# name: (base colour rgb linear, metallic, roughness, extra). Matte gray is the factory paint (src/appearance.ts).
MATERIALS = {
    "riftfin_nozzle": ((0.30, 0.30, 0.32), 0.90, 0.26, {}),
    "riftfin_throat": ((0.012, 0.013, 0.015), 0.30, 0.45, {}),
    "riftfin_fan": ((0.165, 0.219, 0.254), 0.65, 0.45, {}),
    # The scan's own maps read as chrome on the canopy and wheels; the reference (matte-gray/) has smoked glass,
    # satin gunmetal rims and black rubber, so those surfaces get clean flat finishes.
    "riftfin_glass": ((0.006, 0.007, 0.008), 0.0, 0.06, {}),
    "riftfin_rim": ((0.13, 0.135, 0.14), 0.85, 0.36, {}),
    "riftfin_tyre": ((0.018, 0.018, 0.019), 0.0, 0.82, {}),
}
# Taubin (lambda/mu) smoothing irons out the scan's wrinkles without shrinking the body or rounding its vents away
# (a plain Laplacian does both, and spikes on its uneven triangles). Vertices near the two rear nozzle mouths keep
# their shape (the exhaust ports are final): the weight ramps 0 -> 1 between PORT_KEEP and + PORT_FADE metres.
TAUBIN = (.5, -.53)
SMOOTH_ITER, POST_SMOOTH_ITER = 120, 40   # dense scan before the decimation; the decimated body after it
PORT_KEEP, PORT_FADE = .24, .14
RIM_R = .345              # wheel frame: faces further than this from the axle are tyre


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


def drop_scan_tyres(me):
    """Delete the faces of the scan's tyres (inside each old tyre outboard of the wheel well), keeping the fender top."""
    bm = bmesh.new(); bm.from_mesh(me)
    doomed = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        if abs(c.x) < .72:
            continue
        for name, (y, z, r) in OLD_TYRES.items():
            if (c.x < 0) == (WHEELS[name][0] < 0) and math.hypot(c.y - y, c.z - z) < r + .015 and not (n.z > .6 and c.z > z + .35):
                doomed.append(f); break
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    bm.to_mesh(me); bm.free()
    return len(doomed)


def wheel_to_game(me):
    """Sheet wheel -> wheel frame: axle on X with the hub cap on +X, centred, tyre radius TYRE_R; display plate cut off."""
    co = coords(me); up = co[co[:, 2] > WHEEL_PLATE_Z]
    c = up.mean(0); w, v = np.linalg.eigh(np.cov((up - c).T))
    axle = v[:, 0]; e2 = np.cross(axle, (0, 0, 1)); e2 /= np.linalg.norm(e2); e3 = np.cross(axle, e2)
    q = (up - c) @ np.c_[axle, e2, e3]; c = c + np.c_[axle, e2, e3] @ ((q.max(0) + q.min(0)) / 2)
    q = (co - c) @ np.c_[axle, e2, e3]
    radial = np.hypot(q[:, 1], q[:, 2]); r_src = np.percentile(radial[co[:, 2] > WHEEL_PLATE_Z], 99.9)
    hub = radial < .25 * r_src
    if -q[hub, 0].min() > q[hub, 0].max():                         # the hub cap stands proud on the outer face
        q[:, 0] *= -1; q[:, 1] *= -1
    keep = (radial < r_src * 1.005) & (np.abs(q[:, 0]) < .3 * r_src)
    set_coords(me, q * (TYRE_R / r_src))
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[vt for vt in bm.verts if not keep[vt.index]], context="VERTS")
    bm.to_mesh(me); bm.free()
    co = coords(me); mid = (co.max(0) + co.min(0)) / 2             # re-centre on what is left: the tread is round
    set_coords(me, (co - mid) * (TYRE_R / ((co.max(0) - co.min(0))[1:].max() / 2)))
    co = coords(me)
    return co.min(0), co.max(0)


def smooth(ob, iterations):
    """Taubin smoothing over the mesh edges (uniform weights); open borders stay put and the rear nozzle mouths are
    held (Blender frame: y = -game z, z = game y). Returns how many vertices the nozzle hold touches."""
    me = ob.data; co = coords(me); n = len(co); floor = co[:, 2].min()
    d = np.min([np.linalg.norm(co - (x, -NOZZLE_Z, NOZZLE_Y), axis=1) for x in (-NOZZLE_X, NOZZLE_X)], axis=0)
    w = np.clip((d - PORT_KEEP) / PORT_FADE, 0, 1)
    e = np.empty(len(me.edges) * 2, dtype=np.int64); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
    le = np.empty(len(me.loops), dtype=np.int64); me.loops.foreach_get("edge_index", le)
    w[e[np.bincount(le, minlength=len(e)) < 2].ravel()] = 0       # open borders (arches, cut edges) stay put
    a, b = np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]]
    deg = np.maximum(np.bincount(a, minlength=n), 1)[:, None]
    for _ in range(iterations):
        for f in TAUBIN:
            avg = np.stack([np.bincount(a, weights=co[b, k], minlength=n) for k in range(3)], 1) / deg
            co += (f * w)[:, None] * (avg - co)
    co[:, 2] = np.maximum(co[:, 2], max(floor, .001))   # inflate must not sink the floor; 1 mm survives GLB quantization
    set_coords(me, co)
    return int((d < PORT_KEEP + PORT_FADE).sum())


def decimate(ob, tris):
    ob.data.calc_loop_triangles(); have = len(ob.data.loop_triangles)
    mod = ob.modifiers.new("decimate", "DECIMATE"); mod.ratio = min(1.0, tris / have); mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.calc_loop_triangles()
    return have, len(ob.data.loop_triangles)


def scan_materials(src_mat):
    """riftfin_trim: the scan's colour and normal maps at 1024 as satin plastic. riftfin_paint: flat, rig-driven colour."""
    for im in {n.image for n in src_mat.node_tree.nodes if n.type == "TEX_IMAGE"}:
        im.scale(1024, 1024); im.pack()
    trim = src_mat; trim.name = "riftfin_trim"
    paint = trim.copy(); paint.name = "riftfin_paint"
    bsdf = next(n for n in paint.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for socket in ("Base Color", "Metallic", "Roughness", "Normal"):   # the scan normal map is wrinkle noise on paint
        for link in list(bsdf.inputs[socket].links):
            paint.node_tree.links.remove(link)
    bsdf.inputs["Base Color"].default_value = (0.060, 0.065, 0.072, 1.0)   # src/appearance.ts matte-gray #45484c, linear
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Roughness"].default_value = 0.82
    bsdf.inputs["Coat Weight"].default_value = 0.0
    # Trim (intakes, floor, lamp recesses) is satin black plastic: the scan's metal-roughness map made it read as chrome.
    tb = next(n for n in trim.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for socket in ("Metallic", "Roughness"):
        for link in list(tb.inputs[socket].links):
            trim.node_tree.links.remove(link)
    tb.inputs["Metallic"].default_value = 0.0
    tb.inputs["Roughness"].default_value = 0.55
    return paint, trim


def split_paint(me, paint, trim, glass_mat):
    """Per face: glass on the scan's glossy, metallic patch above the beltline; trim where the atlas is dark (intakes,
    grilles) or where the face looks down (floor); paint elsewhere. Both maps are noisy on a scan, so each field is
    diffused over shared vertices first and the split follows panels."""
    images = {n.image.name: n.image for n in trim.node_tree.nodes if n.type == "TEX_IMAGE"}
    uv = np.empty(len(me.loops) * 2); me.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    start = np.empty(len(me.polygons), dtype=np.int64); me.polygons.foreach_get("loop_start", start)
    total = np.empty(len(me.polygons), dtype=np.int64); me.polygons.foreach_get("loop_total", total)
    mid = np.add.reduceat(uv, start) / total[:, None]
    vi = np.empty(len(me.loops), dtype=np.int64); me.loops.foreach_get("vertex_index", vi)
    fi = np.repeat(np.arange(len(me.polygons)), total)
    area = np.empty(len(me.polygons)); me.polygons.foreach_get("area", area)

    def field(image, weights):
        w, h = image.size; px = np.empty(w * h * 4, dtype=np.float32); image.pixels.foreach_get(px); px = px.reshape(h, w, 4)
        f = px[np.clip((mid[:, 1] * h).astype(int), 0, h - 1), np.clip((mid[:, 0] * w).astype(int), 0, w - 1), :3] @ np.array(weights)
        for _ in range(SMOOTH_PASSES):
            vs, vw = np.zeros(len(me.vertices)), np.zeros(len(me.vertices))
            np.add.at(vs, vi, (f * area)[fi]); np.add.at(vw, vi, area[fi])
            f = np.add.reduceat((vs / np.maximum(vw, 1e-12))[vi], start) / total
        return f

    luma = field(images["riftfin-t2_basecolor"], (.2126, .7152, .0722))
    c = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("center", c); c = c.reshape(-1, 3)
    nz = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("normal", nz); nz = nz.reshape(-1, 3)[:, 2]
    glass = (np.abs(c[:, 0]) < np.interp(c[:, 1], CANOPY_Y, CANOPY_W)) & (c[:, 2] > GLASS_Z) & (nz > -.3)
    is_trim = ((luma < PAINT_LUMA) | (nz < -.6)) & ~glass
    me.materials.clear()
    for m in (paint, trim, glass_mat):
        me.materials.append(m)
    me.polygons.foreach_set("material_index", np.where(glass, 2, is_trim.astype(np.int32)).astype(np.int32)); me.update()
    return {"trim": round(float(is_trim.mean()), 3), "glass": round(float(glass.mean()), 3)}


def split_wheel(me, rim, tyre):
    """Wheel frame (axle on X): faces past RIM_R from the axle are rubber, the rest the rim."""
    c = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("center", c); c = c.reshape(-1, 3)
    me.materials.clear(); me.materials.append(rim); me.materials.append(tyre)
    me.polygons.foreach_set("material_index", (np.hypot(c[:, 1], c[:, 2]) > RIM_R).astype(np.int32)); me.update()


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
        ob.parent = spin; ob.rotation_euler = (0, 0, math.pi if side < 0 else 0)   # hub cap outboard on both sides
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


def main():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "riftfin-t2-tripo.blend"))
    sheet = next(o for o in bpy.data.objects if o.type == "MESH")
    paint, trim = scan_materials(sheet.data.materials[0])
    work = bpy.context.scene                                        # the master's scene: modifiers apply in its view layer
    low = bpy.data.collections.new("LOW"); work.collection.children.link(low)

    car = extract(sheet.data, *map(np.array, CAR_BOX), "body")
    yaw = car_to_game(car)
    dropped = drop_scan_tyres(car)
    body = bpy.data.objects.new("body", car); low.objects.link(body)
    wheel = extract(sheet.data, *map(np.array, WHEEL_BOX), "riftfin_wheel")
    wlo, whi = wheel_to_game(wheel)
    wheel_ob = bpy.data.objects.new("wheel_tmp", wheel); low.objects.link(wheel_ob)
    held = smooth(body, SMOOTH_ITER)
    stats = {"body": decimate(body, BODY_TRIS), "wheel": decimate(wheel_ob, WHEEL_TRIS)}
    smooth(body, POST_SMOOTH_ITER)                                  # the collapse leaves faint facets
    bpy.data.objects.remove(wheel_ob)
    for me in (car, wheel):
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.update()
        me.set_sharp_from_angle(angle=math.radians(60))
    mats = make_materials(MATERIALS)
    mask = split_paint(car, paint, trim, mats["riftfin_glass"])
    mask["portHeldVerts"] = held
    split_wheel(wheel, mats["riftfin_rim"], mats["riftfin_tyre"])
    rig_nodes(low, wheel, mats)

    tris = sum(len(o.data.loop_triangles) for o in low.all_objects if o.type == "MESH" and not o.data.calc_loop_triangles())
    print("RIFTFIN_SUMMARY " + json.dumps({"yawDeg": round(yaw, 3), "mask": mask, "scanTyreFaces": dropped, "decimate": stats,
                                            "wheelBounds": [wlo.round(3).tolist(), whi.round(3).tolist()],
                                            "objects": len(low.all_objects), "triangles": tris}))
    sys.stdout.flush()
    for ob in [o for o in work.objects if o.name not in low.all_objects]:   # the sheet (and any sheet camera/light) stays behind
        bpy.data.objects.remove(ob)
    # Datablocks only, uncompressed: save_as_mainfile would also store UI state, including the saving user's home directory.
    bpy.data.libraries.write(os.path.join(HERE, "riftfin-t2.blend"), {work}, compress=False)


main()
