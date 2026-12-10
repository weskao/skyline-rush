"""Verify portable geometry, lake shoreline and flight footprint in Blender."""
from pathlib import Path
from runpy import run_path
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
assert len(parts) == 631 and len({obj.data for obj in parts}) == 98
runout = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-runout-markers.blend"]
assert len(runout) == 4 and len({obj.data for obj in runout}) == 1
banks = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-snowbanks.blend"]
assert len(banks) == 127 and len({obj.data for obj in banks}) == 1
stations = {obj["race_station_m"] for obj in banks}
assert len(stations) == len(banks) and stations <= set(range(2040, 10020, 60))
assert {obj["race_station_m"] for obj in runout} == {10020,10080,10140,10200}

forest = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-fir-bands.blend"]
assert len(forest) == 201 and len({obj.data for obj in forest}) == 3
assert {obj["forest_station_m"] for obj in forest} == set(range(0,4000,60))

lake = [obj for obj in parts if obj.get("source_file") == "aurora-lake-review.blend"]
assert len(lake) == 3 and all("AtlasColor" in obj.data.color_attributes for obj in lake)
centre = kdtree.KDTree(len(road.data.vertices) // 2)
for i in range(0, len(road.data.vertices), 2):
    a, b = road.data.vertices[i:i+2]
    point = road.matrix_world @ ((a.co+b.co)/2)
    point.z = 0
    centre.insert(point, i)
centre.balance()
signs = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-chevrons.blend"]
assert len(signs) == 9 and len({obj.data for obj in signs}) == 2
source = run_path(str(here / "build-runtime-chevrons.py"))["source"]()
expected = {row["metres"]: row for row in source["placements"]}
shapes = {row["turn"]: row for row in source["shapes"]}
for obj in signs:
    p = expected[obj["race_station_m"]]
    assert obj["turn"] == p["turn"]
    assert max(abs(a-b) for a,b in zip(obj.location, (p["x"],-p["z"],p["y"]))) < .001
    assert abs(obj.rotation_euler.z - p["yaw"]) < .0001
    shape = shapes[p["turn"]]
    assert len(obj.data.vertices) * 3 == len(shape["p"])
    assert len(obj.data.polygons) * 3 == len(shape["f"])
    for i, vertex in enumerate(obj.data.vertices):
        x, y, z = shape["p"][3*i:3*i+3]
        assert max(abs(a-b) for a,b in zip(vertex.co,(x,-z,y))) < .00001
    assert all(tuple(f.vertices)==tuple(shape["f"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
    for vertex in obj.data.vertices:
        point = obj.matrix_world @ vertex.co
        point.z = 0
        assert centre.find(point)[2] > 12.5
for piece in lake:
    for vertex in piece.data.vertices:
        point = piece.matrix_world @ vertex.co
        point.z = 0
        assert centre.find(point)[2] > 12.5

shelves = [obj for obj in parts if obj.get("source_file") == "aurora-escarpment.blend"]
assert len(shelves) == 167 and len({obj.data for obj in shelves}) == 1
assert sorted(obj["race_station_m"] for obj in shelves) == list(range(0, 10001, 60))
shelf_data=run_path(str(here/"build-escarpment.py"))["extract"]()
shelf_mesh=shelves[0].data
shelf_colors=shelf_mesh.color_attributes["AtlasColor"].data
p,c,f=(shelf_data[key] for key in ("points","colors","triangles"))
assert len(shelf_mesh.vertices)==len(p)//3 and len(shelf_mesh.polygons)==len(f)//3
for i,v in enumerate(shelf_mesh.vertices):
    x,y,z=p[3*i:3*i+3]
    assert max(abs(a-b) for a,b in zip(v.co,(x,-z,y))) < .00001
    assert max(abs(a-b) for a,b in zip(shelf_colors[i].color[:3],c[3*i:3*i+3])) < .000001
assert all(tuple(face.vertices)==tuple(f[3*i:3*i+3]) for i,face in enumerate(shelf_mesh.polygons))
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
rails = [obj for obj in parts if obj.get("source_file")=="aurora-runtime-lake-rail.blend"]
source = {r["from"]:r for r in run_path(str(here/"build-runtime-lake-rail.py"))["extract"]()}
assert len(rails) == len(source) == 69
for obj in rails:
    row=source[obj["from_m"]]
    assert obj["to_m"] == row["to"] <= 1990
    mesh=obj.data
    p,c,f=(row[k] for k in ("p","c","f"))
    assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(f)//3
    ink=mesh.color_attributes["AtlasColor"].data
    for j,v in enumerate(mesh.vertices):
        x,y,z=p[3*j:3*j+3]
        assert max(abs(a-b) for a,b in zip(obj.matrix_world @ v.co,(x,-z,y))) < .001
        assert max(abs(a-b) for a,b in zip(ink[j].color[:3],c[3*j:3*j+3])) < .000001
    assert all(tuple(face.vertices)==tuple(f[3*j:3*j+3]) for j,face in enumerate(mesh.polygons))
assert not bpy.data.libraries
print("631 Aurora scenery placements, 98 editable meshes, lake sightline and air deck verified")
