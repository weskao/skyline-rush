"""Builds assets-src/tokyo-taxi/tokyo-taxi.blend from nothing (no downloads, no random seed, no personal paths).

Run from the repo root:
  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-taxi/build.py

The Tokyo Afterdark black taxi (TOK-TAXI-01, docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/taxi-turnaround.webp;
panels cropped by ref/crop_panels.py, measurements in asset-brief.md). It drives in road traffic first and is built
to the playable-car contract (node, wheel, lamp and material names, pivots, scale, forward axis) so it can later be
equipped like any player car. Only the LOW collection is created: every object in the file ships. Shape:
build/taxi_body.py, build/taxi_parts.py; mesh, node and material helpers are the Roadster's (assets-src/cars/roadster2/build)
and the Crimson GT's lathe/revolve/tube (assets-src/cars/crimson-gt/build).
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "build"), os.path.join(HERE, "..", "cars", "roadster2", "build"),
                os.path.join(HERE, "..", "cars", "crimson-gt", "build")]

from taxi_parts import build_car  # noqa: E402
from roadster_materials import make_materials  # noqa: E402

# name: (base colour rgb linear, metallic, roughness, extra). *_paint and *_light are driven by the runtime rig when the
# taxi is a player car; in traffic these values stand. No textures: every role is a flat PBR value, so many taxis
# share one material set.
MATERIALS = {
    "taxi_paint": ((0.006, 0.006, 0.007), 0.35, 0.16, {"coat": 1.0, "coat_rough": 0.04}),   # deep black, clearcoat
    # Opaque dark glass (brief: no interior): near black under a clearcoat, double-sided.
    "taxi_glass": ((0.004, 0.005, 0.006), 0.05, 0.06, {"coat": 0.95, "coat_rough": 0.05, "cull": False}),
    "taxi_chrome": ((0.80, 0.80, 0.82), 1.0, 0.10, {}),
    "taxi_trim": ((0.012, 0.012, 0.013), 0.0, 0.55, {}),           # black plastic bumpers, grille back, mirror heads
    "taxi_tire": ((0.025, 0.025, 0.028), 0.0, 0.85, {}),
    "taxi_rim": ((0.62, 0.63, 0.65), 0.85, 0.32, {}),               # silver hubcaps (left.png)
    "taxi_light": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.03, 0.02), "emit_strength": 2.2}),
    "taxi_lamp": ((0.0, 0.0, 0.0), 0.0, 0.4, {"emit": (1.0, 0.90, 0.72), "emit_strength": 3.0}),   # warm halogen
    "taxi_amber": ((0.0, 0.0, 0.0), 0.0, 0.4, {"emit": (1.0, 0.42, 0.04), "emit_strength": 1.2}),
    "taxi_sign": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.66, 0.30), "emit_strength": 1.8}),   # warm roof andon
}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0

low = bpy.data.collections.new("LOW")
scene.collection.children.link(low)

build_car(low, make_materials(MATERIALS))

meshes = [ob for ob in low.all_objects if ob.type == "MESH"]
for ob in meshes:
    ob.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
bpy.ops.object.mode_set(mode="OBJECT")

tris = 0
for ob in meshes:
    ob.data.calc_loop_triangles()
    tris += len(ob.data.loop_triangles)
print("TOKYO_TAXI_SUMMARY " + json.dumps({"objects": len(low.all_objects), "meshes": len(meshes), "triangles": tris}))

# Datablocks only, uncompressed: save_as_mainfile would also store UI state, including the saving user's home directory.
bpy.data.libraries.write(os.path.join(HERE, "tokyo-taxi.blend"), {scene}, compress=False)
