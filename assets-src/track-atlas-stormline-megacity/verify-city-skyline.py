"""Verify the real city-shell placement count and portable route assets."""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(HERE/"stormline-megacity-route-layout.blend"))
scene = bpy.context.scene
parts = [obj for obj in scene.objects if obj.get("atlas_kind")=="source_mesh"]
towers = [obj for obj in parts if obj.get("source_file")=="stormline-runtime-skyline.blend"]
original = [obj for obj in parts if obj not in towers]
assert len(towers)==339 and len({obj.data for obj in towers})==1
assert len({obj["race_edge_id"] for obj in towers})==12
assert len({tuple(obj.color) for obj in towers})>=2
assert all(obj["facade_columns"]>=4 and obj["facade_floors"]>=8 for obj in towers)
assert all(0<obj["facade_seed"]<1 for obj in towers)
shape = towers[0].data
assert len(shape.vertices)==24 and len(shape.polygons)==12
assert shape.uv_layers.get("RuntimeFacadeUV")
assert len(original)==1027 and len({obj.data for obj in original})==2
assert scene["race_length_m"]==14458 and not bpy.data.libraries
print("339 linked native tower shells across 12 edges; all 1,027 floodway and substation pieces preserved.")
