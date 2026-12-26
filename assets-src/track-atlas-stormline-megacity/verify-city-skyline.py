"""Verify the real city-shell placement count and portable route assets."""
from collections import Counter
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(HERE/"stormline-megacity-route-layout.blend"))
scene = bpy.context.scene
parts = [obj for obj in scene.objects if obj.get("atlas_kind")=="source_mesh"]
towers = [obj for obj in parts if obj.get("source_file")=="stormline-runtime-skyline.blend"]
original = [obj for obj in parts if obj.get("source_file") in {
    "stormline-runtime-floodway.blend", "stormline-runtime-substations.blend",
}]
assert Counter(o["source_file"] for o in parts)=={
    "stormline-runtime-floodway.blend":1,
    "stormline-runtime-substations.blend":1026,
    "stormline-runtime-skyline.blend":339,
    "stormline-runtime-shortcuts.blend":27,
    "stormline-runtime-canopies.blend":99,
    "stormline-runtime-pavement.blend":236,
    "stormline-runtime-entry-streetside.blend":199,
    "stormline-runtime-deck-parapets.blend":23,
}
clearance_corner, = (o for o in towers if o.name=="Skyline · s-boulevard · 028")
assert all(abs(a-b)<.001 for a,b in zip(clearance_corner.matrix_world.translation,
    (58.795265,1147.374878,76.493385))), "S Boulevard tower at the old flight-corridor location"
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
print("339 linked native tower shells across 12 edges; all other route modules and the relocated tower verified.")
