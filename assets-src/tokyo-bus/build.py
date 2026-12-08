"""Builds assets-src/tokyo-bus/tokyo-bus.blend and bounds.json from nothing (no downloads, no random seed, no
personal paths).

Run from the repo root:
  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-bus/build.py

Tokyo Afterdark's low-floor city bus (TOK-BUS-01, ref/*.png, asset-brief.md, SPEC.md). Traffic now, a player vehicle
later, so it follows the playable-car contract (src/garage-model-rig.ts): the Roadster's node and material names, nose
toward -Z, origin on the ground, metres. The wheel pivots sit on the Roadster's contract numbers and a static
`<wheel>_axle` offset carries each hub out to the bus's own axle (the Crimson GT's mechanism).

This file only orchestrates; each part of the bus has one owner module under build/ (SPEC.md "Owners"). Collections
(SPEC.md "LOD"): SHELL ships in every LOD, NEAR only in LOD0 (interior, see-through glass), FAR only in LOD1 (opaque
glass), MASTER never (Blender inspection only). scripts/assets/export_glb.py drops them per LOD.
"""
import json
import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "build"), os.path.join(HERE, "..", "roadster2", "build")]

import body  # noqa: E402
import cabin  # noqa: E402
import details  # noqa: E402
import driver  # noqa: E402
import lamps  # noqa: E402
import seating  # noqa: E402
from bus_dims import DESTINATION, MATERIALS, NOZZLE, WIDTH_SCALE  # noqa: E402
from roadster_geom import cylinder, node, part, scale_body_width  # noqa: E402
from roadster_materials import make_materials  # noqa: E402
from roadster_parts import LIFT_PORTS, REAR_PORT_X, WHEELS, WING_POS, HINGE  # noqa: E402

COLLECTIONS = ("SHELL", "NEAR", "FAR", "MASTER")
# PRE runs in the unscaled 2.6 m width, then every collection is fitted to 2.49 m; POST builds in true metres.
MODULES = (body, details, lamps, cabin, driver, seating)


def build_bus(cols, mats):
    body_ob = None
    for module in MODULES:
        if hasattr(module, "pre"):
            made = module.pre(cols, mats)
            body_ob = made if module is body else body_ob
    for name in COLLECTIONS:
        scale_body_width(cols[name], WIDTH_SCALE)
    for module in MODULES:
        if hasattr(module, "post"):
            module.post(cols, mats)
    c = cols["SHELL"]
    # Contract rig nodes the bus has no part for yet: the rig binds them by name, so they exist and carry no mesh.
    wing = node("wing", c, pos=WING_POS)
    blade = node("wing_blade", c, pos=(0, 0, -HINGE), parent=wing)
    node("wing_tip_r", c, pos=(.80, 0, HINGE), parent=blade)
    node("wing_tip_l", c, pos=(-.80, 0, HINGE), parent=blade, scale=(-1, 1, 1))
    node("wing_rams", c, parent=wing)
    # Lift thrusters and fans at the contract lift ports (under the floor), rear nozzles under the rear bumper.
    fans = node("lift_fans", c)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        part("thruster_%02d_nozzle" % i, c, *cylinder((0, -.1, 0), (0, .1, 0), .15, .12, 10), mats["bus_nozzle"], node("thruster_%02d" % i, c, pos=(x, .3, z)))
        part("lift_fan_%02d_disc" % i, c, *cylinder((0, -.0125, 0), (0, .0125, 0), .11, .11, 12), mats["bus_fan"], node("lift_fan_%02d" % i, c, pos=(x, .19, z), parent=fans))
    for i, x in enumerate(REAR_PORT_X, 1):
        part("nozzle_rear_%02d_tube" % i, c, *cylinder((0, 0, -.05), (0, 0, .06), .06, .057, 12), mats["bus_nozzle"], node("nozzle_rear_%02d" % i, c, pos=(x, *NOZZLE)))
    return body_ob


def measure(shell, body):
    """bounds.json, in three.js car space: the collision hull is the body shell (mirrors and lamps stand off it)."""
    xs = [v.co.x for v in body.data.vertices]
    ys = [v.co.y for v in body.data.vertices]
    top = max((ob.matrix_world @ v.co).z for ob in shell.all_objects if ob.type == "MESH" for v in ob.data.vertices)
    tyre = bpy.data.objects["wheel_fl_tire"]
    hub = {n: bpy.data.objects[n + "_spin"].matrix_world.translation for n in WHEELS}
    radius = max(math.hypot(v.co.y, v.co.z) for v in tyre.data.vertices)
    r4 = lambda v: round(v, 4)  # noqa: E731
    return {
        "id": "tokyo-bus", "units": "metres", "forward": "-Z", "up": "+Y",
        "length": r4(max(ys) - min(ys)), "width": r4(max(xs) - min(xs)), "height": r4(top),
        "wheelbase": r4(abs(hub["wheel_fl"].y - hub["wheel_rl"].y)), "wheelRadius": r4(radius),
        "front": r4(max(ys)), "rear": r4(-min(ys)),
        "frontAxleZ": r4(-hub["wheel_fl"].y), "rearAxleZ": r4(-hub["wheel_rl"].y), "track": r4(hub["wheel_fr"].x - hub["wheel_fl"].x),
        "tyreBottom": r4(hub["wheel_fl"].z - radius),
        "rearPortOffset": [0, r4(NOZZLE[0] - 0.64), r4(NOZZLE[1] - 2.39)],
        "destination": DESTINATION,
    }


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    cols = {}
    for name in COLLECTIONS:
        cols[name] = bpy.data.collections.new(name)
        scene.collection.children.link(cols[name])
    mats = make_materials(MATERIALS)
    body = build_bus(cols, mats)

    meshes = [ob for ob in scene.collection.all_objects if ob.type == "MESH"]
    for mat in mats.values():
        mat.use_backface_culling = True   # exported single-sided: traffic draws front faces only
    for ob in meshes:
        bm = bmesh.new()                  # every shell faces outward, whatever winding its helper wrote
        bm.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.set_sharp_from_angle(angle=math.radians(40))   # flat panels stay flat under smooth shading
        ob.select_set(True)
    # One shared UV atlas across every shipping mesh, as the other cars have; a mesh with its own texture layout
    # (the LED boards) sets the custom property keep_uv and is left out.
    for ob in meshes:
        ob.select_set(not ob.get("keep_uv"))
    bpy.context.view_layer.objects.active = next(ob for ob in meshes if not ob.get("keep_uv"))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.context.view_layer.update()
    tris = {}
    for ob in meshes:
        ob.data.calc_loop_triangles()
        key = ob.users_collection[0].name
        tris[key] = tris.get(key, 0) + len(ob.data.loop_triangles)
    bounds = measure(cols["SHELL"], body)
    with open(os.path.join(HERE, "bounds.json"), "w", encoding="utf-8") as out:
        json.dump(bounds, out, ensure_ascii=False, indent=2)
        out.write("\n")
    print("TOKYO_BUS_SUMMARY " + json.dumps({"objects": len(scene.collection.all_objects), "triangles": tris, **bounds}, ensure_ascii=False))
    # Datablocks only, uncompressed: save_as_mainfile would also store UI state, including the saving user's home directory.
    bpy.data.libraries.write(os.path.join(HERE, "tokyo-bus.blend"), {scene}, compress=False)


main()
