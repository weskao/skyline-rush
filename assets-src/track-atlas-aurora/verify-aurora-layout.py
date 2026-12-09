"""Verify portable geometry, lake shoreline and flight footprint in Blender."""
from pathlib import Path

import bpy

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "aurora-route-layout.blend"))
scene = bpy.context.scene
assert scene.unit_settings.system == "METRIC" and scene["race_length_m"] == 10000
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert (road["from_m"], road["to_m"]) == (-60, 10220)
for i in range(0, len(road.data.vertices), 2):
    a, b = road.data.vertices[i:i + 2]
    assert abs((b.co - a.co).length - 24) < .001
deck, = (obj for obj in scene.objects if obj.get("atlas_kind") == "air_deck")
assert (deck["from_m"], deck["to_m"]) == (9020, 9520)
assert abs((deck.data.vertices[1].co - deck.data.vertices[0].co).length - 6) < .001
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len(parts) == 218 and len({obj.data for obj in parts}) == 19
shelves = [obj for obj in parts if obj.get("source_file") == "aurora-escarpment.blend"]
assert len(shelves) == 167 and len({obj.data for obj in shelves}) == 1
assert sorted(obj["race_station_m"] for obj in shelves) == list(range(0, 10001, 60))
# The lake is on the right before 1.990 km; every sampled shelf must stay inland.
for shelf in shelves:
    m = shelf["race_station_m"]
    if m >= 1990:
        continue
    ix = next(i for i, value in enumerate(road.data.attributes["RaceStationM"].data) if value.value == m)
    a, b = road.data.vertices[ix:ix + 2]
    mid = road.matrix_world @ ((a.co + b.co) / 2)
    outward = b.co - a.co
    assert (shelf.location - mid).dot(outward.normalized()) < -37.5
assert not bpy.data.libraries
print("218 Aurora scenery placements, 19 editable meshes, lake sightline and air deck verified")
