"""Verify portable geometry, lake shoreline and flight footprint in Blender."""
from pathlib import Path
from runpy import run_path
from mathutils import Matrix, kdtree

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

runout = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-runout-markers.blend"]
assert len(runout) == 4 and len({obj.data for obj in runout}) == 1
banks = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-snowbanks.blend"]
assert len(banks) == 127 and len({obj.data for obj in banks}) == 1
stations = {obj["race_station_m"] for obj in banks}
assert len(stations) == len(banks) and stations <= set(range(2040, 10020, 60))
assert {obj["race_station_m"] for obj in runout} == {10020,10080,10140,10200}

forest = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-fir-bands.blend"]
fir_parts = run_path(str(here / "build-runtime-fir-bands.py"))["extract"]()
assert len(fir_parts) == 3 and len({obj.data for obj in forest}) == 3
assert len(forest) == sum(len(part["poses"]) for part in fir_parts)
basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()
for part in fir_parts:
    name = part["name"]
    objects = {obj["forest_station_m"]: obj for obj in forest if obj.data.name == name}
    assert set(objects) == {pose["station"] for pose in part["poses"]}
    mesh = next(iter(objects.values())).data
    p, f = part["positions"], part["indices"]
    assert len(mesh.vertices) == len(p) // 3 and len(mesh.polygons) == len(f) // 3
    for i, v in enumerate(mesh.vertices):
        x, y, z = p[3*i:3*i+3]
        assert max(abs(a-b) for a,b in zip(v.co, (x, -z, y))) < .00001
    assert all(tuple(face.vertices) == tuple(f[3*i:3*i+3]) for i, face in enumerate(mesh.polygons))
    assert max(abs(a-b) for a,b in zip(mesh.materials[0].diffuse_color[:3], part["color"])) < .000001
    for pose in part["poses"]:
        obj = objects[pose["station"]]
        expected = basis @ Matrix([pose["transform"][i::4] for i in range(4)]) @ inverse
        assert max(abs(a-b) for x,y in zip(obj.matrix_world, expected) for a,b in zip(x,y)) < .001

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
assert len(signs) == 12 and len({obj.data for obj in signs}) == 2
source = run_path(str(here / "build-runtime-chevrons.py"))["source"]()
expected = {row["metres"]: row for row in source["placements"]}
assert {obj["race_station_m"] for obj in signs} == set(expected)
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

all_shelves = [obj for obj in parts if obj.get("source_file") == "aurora-escarpment.blend"]
shoulder, = (obj for obj in all_shelves if obj["race_station_m"] == 3474)
shelves = [obj for obj in all_shelves if obj != shoulder]
assert len(shelves) == 167 and len({obj.data for obj in all_shelves}) == 1
assert sorted(obj["race_station_m"] for obj in shelves) == list(range(0, 10001, 60))
shelf_data=run_path(str(here/"build-escarpment.py"))["extract"]()
profile = shelf_data["shoulder"]
h, m = profile["high"], profile["medium"]
assert h["count"] == 21 and m["count"] == 17 and h["matrix"] == m["matrix"]
assert profile["low"]["count"] == 10 and profile["highLowSurface"]["count"] == 20
assert all(row["count"] == 20 for row in profile["controls"])
expected_shoulder = basis @ Matrix([h["matrix"][i::4] for i in range(4)]) @ inverse
assert max(abs(a-b) for x,y in zip(shoulder.matrix_world, expected_shoulder) for a,b in zip(x,y)) < .001
for vertex in shoulder.data.vertices:
    point = shoulder.matrix_world @ vertex.co
    point.z = 0
    assert centre.find(point)[2] > 28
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
def verify_rails(label, builder, count, min_m, max_m):
    rails = [obj for obj in parts if obj.get("source_file") == f"aurora-runtime-{label}-rail.blend"]
    source = {r["from"]: r for r in run_path(str(here / builder))["extract"]()}
    assert len(rails) == len(source) == count
    assert {obj["from_m"] for obj in rails} == source.keys()
    for obj in rails:
        row = source[obj["from_m"]]
        assert min_m <= obj["from_m"] < obj["to_m"] == row["to"] <= max_m
        mesh = obj.data
        p,c,f = (row[k] for k in ("p", "c", "f"))
        assert len(mesh.vertices) == len(p)//3 and len(mesh.polygons) == len(f)//3
        ink = mesh.color_attributes["AtlasColor"].data
        for j,v in enumerate(mesh.vertices):
            x,y,z = p[3*j:3*j+3]
            point = obj.matrix_world @ v.co
            assert max(abs(a-b) for a,b in zip(point, (x, -z, y))) < .001
            assert max(abs(a-b) for a,b in zip(ink[j].color[:3], c[3*j:3*j+3])) < .000001
            point.z = 0
            assert centre.find(point)[2] > 12.5
        assert all(tuple(face.vertices) == tuple(f[3*j:3*j+3]) for j,face in enumerate(mesh.polygons))
    return rails


verify_rails("lake", "build-runtime-lake-rail.py", 69, 0, 1990)
bend = verify_rails("bend", "build-runtime-bend-rail.py", 20, 1990, 4000)
# The 421 fixed placements exclude the individually verified signs, firs and bend rails.
ridge, = [obj for obj in parts if obj.get("source_file") == "aurora-runtime-gallery-ridge.blend"]
ridge_source = run_path(str(here / "build-runtime-gallery-ridge.py"))["extract"]()
mesh = ridge.data
assert len(mesh.vertices) * 3 == len(ridge_source["p"])
assert len(mesh.polygons) * 3 == len(ridge_source["f"])
ink = mesh.color_attributes["AtlasColor"].data
for i, vertex in enumerate(mesh.vertices):
    x, y, z = ridge_source["p"][3*i:3*i+3]
    assert max(abs(a-b) for a, b in zip(ridge.matrix_world @ vertex.co, (x, -z, y))) < .001
    assert max(abs(a-b) for a, b in zip(ink[i].color[:3], ridge_source["c"][3*i:3*i+3])) < 1e-6
for i, face in enumerate(mesh.polygons):
    assert tuple(face.vertices) == tuple(ridge_source["f"][3*i:3*i+3])
base_parts = [obj for obj in parts if obj != ridge]
assert len(base_parts) == 422 + len(signs) + len(forest) + len(bend)
assert len({obj.data for obj in base_parts}) == 98 + len({obj.data for obj in bend})
assert not bpy.data.libraries
print(f"{len(parts)} Aurora placements, linked firs, both rail groups, lake sightline and air deck verified")
