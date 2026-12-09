"""Verify the native station locations and continuous riverside structures."""
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "taipei-route-layout.blend"))
scene = bpy.context.scene
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert scene["race_length_m"] == 10000 and (road["from_m"], road["to_m"]) == (0, 10220)
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len(parts) == 394 and len({obj.data for obj in parts}) == 130
rows = road.data.attributes["RaceStationM"].data
for label, station, scale, side in [("office", 1600, 1.7, -128), ("gate", 2070, 1.12, 71), ("temple", 5150, 1.25, -75)]:
    members = [obj for obj in parts if obj.get("source_file") == f"taipei-runtime-{label}.blend"]
    anchor, = {obj.parent for obj in members}
    assert anchor["race_station_m"] == station and abs(anchor.scale.x - scale) < .0001
    ix = min(range(0, len(rows), 2), key=lambda i: abs(rows[i].value - station))
    a, b = road.data.vertices[ix:ix + 2]
    midpoint = road.matrix_world @ ((a.co + b.co) / 2)
    assert abs((anchor.location - midpoint).dot((b.co-a.co).normalized()) - side) < 1
quay = sorted(obj.name for obj in parts if obj.get("source_file") == "taipei-runtime-riverbank.blend")
assert len(quay) == 105 and quay[0].endswith("7040 m") and quay[-1].endswith("9536 m")
stalls = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-market-stalls.blend"]
assert len(stalls) == 15 and len({obj.data for obj in stalls}) == 1
assert not bpy.data.libraries
print("394 Taipei scenery placements, 130 editable meshes, three positioned landmarks verified")
