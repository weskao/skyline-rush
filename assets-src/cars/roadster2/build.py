"""Builds assets-src/cars/roadster2/roadster2.blend from nothing (no downloads, no random seed, no personal paths).

Run from the repo root:
  "$BLENDER_BIN" --background --factory-startup --python assets-src/cars/roadster2/build.py

The Roadster 2 master is a procedural port of the existing Garage car, with the node names, pivots,
wing travel, rear/lift ports and lift fans (Task 4b) the runtime rig binds to (src/garage-model-rig.ts, src/effects.js).
Only the LOW collection is created: every object in the file ships. Helpers: build/roadster_*.py.
"""
import json
import os
import runpy
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "build"))

from roadster_materials import make_materials  # noqa: E402
from roadster_parts import add_diffuser_gate, add_photo_fender_trim, build_car  # noqa: E402

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0

low = bpy.data.collections.new("LOW")
scene.collection.children.link(low)

mats = runpy.run_path(os.path.join(HERE, "finish-photo-body.py"))["apply_finish_to_blender"](make_materials())
build_car(low, mats)
review_path = os.environ.get("ROADSTER_BLEND_OUT")
if not review_path:
    add_diffuser_gate(low, mats["roadster_carbon"])

# One shared UV atlas across every shipping mesh (bake.py bakes normal + AO into it): equal texel
# density per island, packed together into 0..1.
meshes = [ob for ob in low.all_objects if ob.type == "MESH" and not (ob.name.startswith("wheel_") and ob.name.endswith(("_inset", "_blades", "_hub")))]
for ob in meshes:
    ob.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
bpy.ops.object.mode_set(mode="OBJECT")
add_photo_fender_trim(low, mats)

tris = 0
for ob in low.all_objects:
    if ob.type == "MESH":
        ob.data.calc_loop_triangles()
        tris += len(ob.data.loop_triangles)
print("ROADSTER2_SUMMARY " + json.dumps({"objects": len(low.all_objects), "triangles": tris}))

# Datablocks only, uncompressed (as pipeline-probe): save_as_mainfile would also store UI state,
# including the saving user's home directory.
if review_path:
    from roadster_review_form import fit_review_form
    from roadster_review_rear import shape_review_ports

    fit_review_form(low)
    shape_review_ports(low)
    add_diffuser_gate(low, mats["roadster_carbon"], animate=True)
    scene.frame_end = 76
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=review_path)
else:
    bpy.data.libraries.write(os.path.join(HERE, "roadster2.blend"), {scene}, compress=False)
