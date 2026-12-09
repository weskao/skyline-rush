"""Verify portable geometry, lake shoreline and flight footprint in Blender."""
from pathlib import Path
from mathutils import kdtree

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
assert len(parts) == 451 and len({obj.data for obj in parts}) == 27
runout = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-runout-markers.blend"]
assert len(runout) == 4 and len({obj.data for obj in runout}) == 1
banks = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-snowbanks.blend"]
assert len(banks) == 127 and len({obj.data for obj in banks}) == 1
stations = {obj["race_station_m"] for obj in banks}
assert len(stations) == len(banks) and stations <= set(range(2040, 10020, 60))
assert {obj["race_station_m"] for obj in runout} == {10020,10080,10140,10200}

forest = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-fir-bands.blend"]
assert len(forest) == 99 and len({obj.data for obj in forest}) == 3
assert {obj["forest_station_m"] for obj in forest} == set(range(2040,4000,60))

lake = [obj for obj in parts if obj.get("source_file") == "aurora-lake-review.blend"]
assert len(lake) == 3 and all("AtlasColor" in obj.data.color_attributes for obj in lake)
centre = kdtree.KDTree(len(road.data.vertices) // 2)
for i in range(0, len(road.data.vertices), 2):
    a, b = road.data.vertices[i:i+2]
    point = road.matrix_world @ ((a.co+b.co)/2)
    point.z = 0
    centre.insert(point, i)
centre.balance()
for piece in lake:
    for vertex in piece.data.vertices:
        point = piece.matrix_world @ vertex.co
        point.z = 0
        assert centre.find(point)[2] > 12.5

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
late = [obj for obj in shelves if obj["race_station_m"] >= 6360]
high = [obj for obj in late if obj.scale.z > 28]
assert len(high) >= 18 and any(obj.scale.z < 12 for obj in late)
for shelf in high:
    m = shelf["race_station_m"]
    ix = next(i for i, value in enumerate(road.data.attributes["RaceStationM"].data) if value.value == m)
    a, b = road.data.vertices[ix:ix + 2]
    mid = road.matrix_world @ ((a.co + b.co) / 2)
    assert abs((shelf.location - mid).dot((b.co-a.co).normalized())) > 65
assert not bpy.data.libraries
print("451 Aurora scenery placements, 27 editable meshes, lake sightline and air deck verified")
