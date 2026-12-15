"""Verify the portable Alpine scene and its authored off-road railway."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Vector, kdtree

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "alpine-route-layout.blend"))
scene = bpy.context.scene
assert scene.unit_settings.system == "METRIC" and scene["race_length_m"] == 10000
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert (road["from_m"], road["to_m"]) == (0, 10220)
assert all(polygon.normal.z > .9 for polygon in road.data.polygons)
rows = road.data.attributes["RaceStationM"].data
index = kdtree.KDTree(len(rows) // 2)
for i in range(0, len(rows), 2):
    a, b = road.data.vertices[i:i + 2]
    assert abs((b.co - a.co).length - 24) < .001
    middle = road.matrix_world @ ((a.co + b.co) / 2)
    middle.z = 0
    index.insert(middle, i)
index.balance()
branch, = (obj for obj in scene.objects if obj.get("atlas_kind") == "air_corridor")
assert (branch["from_m"], branch["to_m"]) == (3100, 3600)
assert abs((branch.data.vertices[1].co - branch.data.vertices[0].co).length - 6) < .001
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
slopes = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-slope-banks.blend"]
train = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-rack-train.blend"]
assert len(train) == 3 and len({car.data for car in train}) == 1
assert {car["race_station_m"] for car in train} == {3908,3924,3940}
assert all("AtlasColor" in car.data.color_attributes for car in train)
roofs = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-hut-roofs.blend"]

def verify_linked_props(archive, builder, part_key, count):
    objects = [obj for obj in parts if obj.get("source_file") == archive]
    tool = run_path(str(Path(__file__).with_name(builder)))
    data = tool["extract"]()
    assert len(objects) == len(data["rows"]) == count and len({obj.data for obj in objects}) == 2
    rows = {(row["station"],row["side"],row["i"]):row for row in data["rows"]}
    assert {(obj["race_station_m"],obj["road_side"],obj[part_key]) for obj in objects} == rows.keys()
    for obj in objects:
        row = rows[(obj["race_station_m"],obj["road_side"],obj[part_key])]
        expected = tool["matrix_for"](row["m"])
        assert max(abs(a-b) for p,q in zip(obj.matrix_world,expected) for a,b in zip(p,q)) < .001
        shape = data["parts"][row["role"]]
        assert len(obj.data.vertices)*3 == len(shape["p"])
        for i,v in enumerate(obj.data.vertices):
            x,y,z = shape["p"][3*i:3*i+3]
            assert max(abs(a-b) for a,b in zip(v.co,(x,-z,y))) < .00001
        assert all(tuple(f.vertices)==tuple(shape["f"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
        assert max(abs(a-b) for a,b in zip(obj.data.materials[0].diffuse_color[:3],shape["color"])) < .00001
    return objects

rocks = verify_linked_props("alpine-runtime-uphill-rocks.blend","build-runtime-uphill-rocks.py","rock_part",120)
pines = verify_linked_props("alpine-runtime-pine-footings.blend","build-runtime-pine-footings.py","pine_part",444)
ridge, = (obj for obj in parts if obj.get("source_file") == "alpine-runtime-avalanche-landmark.blend")
ridge_tool = run_path(str(here / "build-runtime-avalanche-landmark.py"))
ridge_runtime = ridge_tool["extract"]()
assert ridge["race_station_m"] == ridge_runtime["station"] == 6060
assert ridge["road_side"] == ridge_runtime["side"] == -1 and ridge["offset_m"] == ridge_runtime["offset"] == 145
assert ridge["collision_role"] == "visual only"
matrix = ridge_tool["matrix_for"](ridge_runtime["matrix"])
assert max(abs(a-b) for p,q in zip(ridge.matrix_world,matrix) for a,b in zip(p,q)) < .001
assert len(ridge.data.vertices)*3 == len(ridge_runtime["p"]) and len(ridge.data.polygons)*3 == len(ridge_runtime["f"])
for i,vertex in enumerate(ridge.data.vertices):
    x,y,z = ridge_runtime["p"][3*i:3*i+3]
    assert max(abs(a-b) for a,b in zip(vertex.co,(x,-z,y))) < .00001
    tint = ridge.data.color_attributes["AtlasColor"].data[i].color
    assert max(abs(a-b) for a,b in zip(tint[:3],ridge_runtime["colors"][3*i:3*i+3])) < .00001
assert all(tuple(f.vertices) == tuple(ridge_runtime["f"][3*i:3*i+3]) for i,f in enumerate(ridge.data.polygons))
previous = [obj for obj in parts if obj not in slopes and obj not in train and obj not in roofs and obj not in rocks and obj not in pines and obj != ridge]
assert len(previous) == 298 and len({obj.data for obj in previous}) == 112
assert len(slopes) == 176 and len({obj.data for obj in slopes}) == 176
runtime_slopes = run_path(str(here/"build-runtime-slope-banks.py"))["extract"]()
by_label = {obj.name: obj for obj in slopes}
for record in runtime_slopes:
    label = f"Slope {'L' if record['side'] == 0 else 'R'} · {record['station']:05d} m"
    obj = by_label[label]
    colors = obj.data.color_attributes["AtlasColor"].data
    mask = obj.data.attributes["AtlasAlpineSlope"].data
    assert len(colors) == len(mask) == len(obj.data.vertices) == len(record["vertices"]) // 3
    for i, vertex in enumerate(obj.data.vertices):
        x,y,z = record["vertices"][i*3:i*3+3]
        assert (obj.matrix_world @ vertex.co - Vector((x,-z,y))).length < .004
        assert max(abs(p-q) for p,q in zip(colors[i].color[:3],record["colors"][i*3:i*3+3])) < 1e-6, (label, i, tuple(colors[i].color[:3]), record["colors"][i*3:i*3+3])
        assert abs(mask[i].value-record["mask"][i]) < 1e-6
    assert [list(face.vertices) for face in obj.data.polygons] == record["faces"]
print("Verified exact vertex colors, geometry and rock masks in 176 editable Alpine slope banks.")

for side in ("L","R"):
    side_banks = sorted((obj for obj in slopes if obj.name.startswith(f"Slope {side} · ")),
                        key=lambda obj: obj["race_station_m"])
    assert [obj["race_station_m"] for obj in side_banks] == list(range(0,10560,120))
    for a, b in zip(side_banks, side_banks[1:]):
        assert len(a.data.polygons) == len(b.data.polygons) == 60
        a_mask = a.data.attributes["AtlasAlpineSlope"].data
        b_mask = b.data.attributes["AtlasAlpineSlope"].data
        assert {round(a_mask[i].value,2) for i in range(4)} == {0.,.32,.94,1.}
        for i in range(4):
            p = a.matrix_world @ a.data.vertices[-4+i].co
            q = b.matrix_world @ b.data.vertices[i].co
            assert (p-q).length < .004
            assert abs(a_mask[len(a_mask)-4+i].value-b_mask[i].value) < 1e-6
granite = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-granite.blend"]
assert len(granite) == 32 and len({obj.data for obj in granite}) == 32
for obj in granite:
    assert "AtlasColor" in obj.data.color_attributes
    for v in obj.data.vertices:
        point = obj.matrix_world @ v.co
        point.z = 0
        assert index.find(point)[2] > 16, (obj.name, tuple(point))
scree = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-chute-scree.blend"]
assert len(scree) == 19 and sum(len(obj.data.polygons) for obj in scree) == 2076
assert all("AtlasColor" in obj.data.color_attributes for obj in scree)
for obj in scree:
    for v in obj.data.vertices:
        point=obj.matrix_world @ v.co
        point.z=0
        assert index.find(point)[2]>17, (obj.name, tuple(point))
valley = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-descent-valley.blend"]
assert len(valley) == 15 and all("AtlasColor" in obj.data.color_attributes for obj in valley)
assert max(len(obj.data.polygons) for obj in valley) <= 80
for obj in valley:
    for v in obj.data.vertices:
        point=obj.matrix_world @ v.co
        point.z=0
        assert index.find(point)[2]>50, (obj.name, tuple(point))
parapets = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-descent-parapets.blend"]
assert len(parapets) == 10 and all("AtlasColor" in obj.data.color_attributes for obj in parapets)
rail = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-rack-bed.blend"]
assert len(rail) == 15
fascia_vertices = 0
for obj in rail:
    chunk = int(obj.name.split(" · ")[1].split()[0])
    start, stop = max(3180, chunk), min(4920, chunk + 120)
    rows = [start, *range((start//8+1)*8, stop, 8), stop]
    expected = {44*i+j: rows[i+j%2]+2 for i in range(len(rows)-1) for j in range(4)}
    attr = obj.data.attributes["AtlasRackStation"]
    assert attr.domain == "POINT" and attr.data_type == "FLOAT"
    assert all(value.value == expected.get(i,0) for i,value in enumerate(attr.data))
    assert any(node.label == "Alpine rack fascia · static stone courses"
               for node in obj.data.materials[0].node_tree.nodes)
    fascia_vertices += len(expected)
    for i in range(0, len(obj.data.vertices), 10):
        vertex = obj.data.vertices[i]
        point = obj.matrix_world @ vertex.co
        point.z = 0
        _, _, distance = index.find(point)
        assert distance > 13.0, (obj.name, distance)
assert fascia_vertices == 872
cables = [obj for obj in parts if obj.get("source_file") == "alpine-runtime-rack-catenary.blend"]
assert len(cables) == 15 and all("AtlasColor" in obj.data.color_attributes for obj in cables)
assert sum(len(obj.data.polygons) for obj in cables) == 1896
for obj in cables:
    for i in range(0, len(obj.data.vertices), 8):
        vertex = obj.data.vertices[i]
        point = obj.matrix_world @ vertex.co
        point.z = 0
        assert index.find(point)[2] > 16, (obj.name, tuple(point))
assert not bpy.data.libraries
roof_tool=run_path(str(Path(__file__).with_name("build-runtime-hut-roofs.py")))
roof_data=roof_tool["extract"]()
rows=sorted(roof_data["rows"],key=lambda row:(row["s"],row["side"]))
assert len(roofs)==len(rows)==120 and len({obj.data for obj in roofs})==1
for o,row in zip(sorted(roofs,key=lambda obj:(obj["race_station_m"],obj["road_side"])),rows,strict=True):
    assert abs(o["race_station_m"]-row["s"])<.001 and o["road_side"]==row["side"]
    expected=roof_tool["matrix_for"](row["m"])
    assert max(abs(a-b) for x,y in zip(o.matrix_world,expected) for a,b in zip(x,y))<.001
mesh=roofs[0].data
assert len(mesh.vertices)==24 and len(mesh.polygons)==8
for i,vertex in enumerate(mesh.vertices):
    x,y,z=roof_data["p"][3*i:3*i+3]
    assert max(abs(a-b) for a,b in zip(vertex.co,(x,-z,y)))<.00001
assert not bpy.data.libraries
print(f"{len(parts)} Alpine placements, including {len(roofs)} slate gables, {len(rocks)} granite parts, and {len(pines)} pine parts; route and flight guide unchanged.")
