"""Verify the native station locations and continuous riverside structures."""
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "taipei-route-layout.blend"))
scene = bpy.context.scene
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert scene["race_length_m"] == 10000 and (road["from_m"], road["to_m"]) == (0, 10220)
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len(parts) == 556 and len({obj.data for obj in parts}) == 131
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
far_bank = 0
skyline = 0
for obj in parts:
    if obj.get("source_file") != "taipei-runtime-riverbank.blend":
        continue
    terrain = obj.data
    marks = terrain.attributes["RiverCode"].data
    water, shore = set(), set()
    for vertex, mark in zip(terrain.vertices, marks, strict=True):
        station, offset, kind = mark.vector
        point = obj.matrix_world @ vertex.co
        key = station, offset
        if kind == 1:
            assert abs(point.z + 3.25) < .001
            if offset >= 114:
                water.add(key)
        if kind == 2:
            far_bank += 1
            if abs(point.z + 3.25) < .001:
                shore.add(key)
        if kind == 3:
            skyline += 1
            assert offset > 150 and point.z > -2
    assert shore and shore <= water
assert far_bank > 400 and skyline > 200
stalls = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-market-stalls.blend"]
assert len(stalls) == 15 and len({obj.data for obj in stalls}) == 1
studs = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-approach-studs.blend"]
assert len(studs) == 162 and len({obj.data for obj in studs}) == 1
assert len({tuple(obj.matrix_world.translation) for obj in studs}) == 162
assert {obj.name.split(" · ")[1] for obj in studs} == {f"{s:04d} m" for s in range(96,1700,20)}
assert not bpy.data.libraries
print("556 Taipei scenery placements, 131 editable meshes, three positioned landmarks verified")
