"""Verify the native station locations and continuous riverside structures."""
from pathlib import Path
from mathutils import kdtree, Matrix, Vector
from runpy import run_path

import bpy

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "taipei-route-layout.blend"))
scene = bpy.context.scene
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert scene["race_length_m"] == 10000 and (road["from_m"], road["to_m"]) == (0, 10220)
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len(parts) == 863 and len({obj.data for obj in parts}) == 252
rows = road.data.attributes["RaceStationM"].data
for label, station, scale, side in [("office", 1600, 1.7, -128), ("gate", 2070, 1.12, 71), ("temple", 5150, 1.25, -75)]:
    members = [obj for obj in parts if obj.get("source_file") == f"taipei-runtime-{label}.blend"]
    anchor, = {obj.parent for obj in members}
    assert anchor["race_station_m"] == station and abs(anchor.scale.x - scale) < .0001
    ix = min(range(0, len(rows), 2), key=lambda i: abs(rows[i].value - station))
    a, b = road.data.vertices[ix:ix + 2]
    midpoint = road.matrix_world @ ((a.co + b.co) / 2)
    assert abs((anchor.location - midpoint).dot((b.co-a.co).normalized()) - side) < 1
# The portable layout retains the same two relative wind keys as the office kit.
flag = [obj for obj in parts if obj.name.startswith('taipei-office-flag')]
assert len(flag) == 4 and all(obj.parent["race_station_m"] == 1600 for obj in flag)
for obj in flag:
    if obj.name.startswith('taipei-office-flagpole'):
        assert obj.data.shape_keys is None
        continue
    keys = obj.data.shape_keys.key_blocks
    assert list(keys.keys()) == ["Reference still", "Wind cosine", "Wind sine"]
    def coordinates(frame):
        scene.frame_set(frame)
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        return [v.co.copy() for v in evaluated.data.vertices]
    still, moving = coordinates(1), coordinates(14)
    assert all((a.co - b).length < .0001 for a, b in zip(obj.data.vertices, still))
    assert max((a - b).length for a,b in zip(still,moving)) > .01
    assert all((a-b).length < .0001 for a,b in zip(still,moving) if abs(a.x-.14)<.0001)
scene.frame_set(1)
temple_roofs = [obj for obj in parts if obj.name.startswith('taipei-swept-eave')]
temple_lanterns = [obj for obj in parts if obj.name.startswith('taipei-temple-paper-lantern')]
assert len(temple_roofs) == 2 and len(temple_lanterns) == 4
for obj in temple_roofs + temple_lanterns:
    assert obj.data.uv_layers.get('Temple surface') is not None
    assert obj.parent["race_station_m"] == 5150
for obj in temple_lanterns:
    assert obj.data.materials[0].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value > .5
quay = sorted(obj.name for obj in parts if obj.get("source_file") == "taipei-runtime-riverbank.blend")
assert len(quay) == 133 and any(name.endswith("7040 m") for name in quay) and any(name.endswith("10208 m") for name in quay)
river_sources = {f"Taipei quay and river · {int(row['s'])} m": row for row in
                 run_path(str(here/"build-runtime-riverbank.py"))["extract"]()}
assert len(river_sources) == 133
for obj in (n for n in parts if n.get("source_file") == "taipei-runtime-riverbank.blend"):
    row = river_sources[obj.name]
    mesh = obj.data
    palette = mesh.color_attributes["AtlasColor"].data
    codes = mesh.attributes["RiverCode"].data
    assert len(palette) == len(codes) == len(mesh.vertices) == len(row["vertices"]) // 3
    for i, vertex in enumerate(mesh.vertices):
        x,y,z = row["vertices"][3*i:3*i+3]
        p = obj.matrix_world @ vertex.co
        assert (p-Vector((x,-z,y))).length < .002
        rgb = row["colors"][3*i:3*i+3]
        assert max(abs(a-b) for a,b in zip(palette[i].color[:3],rgb)) < 1e-6, (obj.name,i,palette[i].color[:3],rgb)
        assert max(abs(a-b) for a,b in zip(codes[i].vector,row["codes"][3*i:3*i+3])) < .001
    assert all(tuple(f.vertices)==tuple(row["faces"][3*i:3*i+3]) for i,f in enumerate(mesh.polygons))
print("Verified the runtime palette, river codes and faces in 133 editable Taipei quay sections.")

far_bank = 0
skyline = 0
parapet = 0
amber = 0
tower_floors = set()
runout_water = set()
runout_seam = {}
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
            if station > 9560:
                runout_water.add(station)
                assert offset <= 114.001
            if station == 9560:
                joined = tuple(round(v, 3) for v in point)
                runout_seam[joined] = runout_seam.get(joined, 0) + 1
            if offset >= 114:
                water.add(key)
        if kind == 2:
            far_bank += 1
            if abs(point.z + 3.25) < .001:
                shore.add(key)
        if kind == 3:
            skyline += 1
            assert offset > 150 and point.z > -2
        if kind in (-2, 5):
            assert 12.5 < offset < 14 and 7330 <= station <= 9560
            assert int((station - 7040) // 12) * 12 + 7040 not in (8948, 9308, 9380, 9500, 9524)
            parapet += kind == 5
            amber += kind == -2
        if kind in (6, 7):
            assert 8816 < station < 8840 and 370 < offset < 415
            if kind == 7:
                tower_floors.add(round(point.z))
    assert shore and shore <= water
assert far_bank > 400 and skyline > 200 and parapet > 1000 and amber > 600
assert len(tower_floors) >= 10 and 215 < max(tower_floors) < 230
stalls = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-market-stalls.blend"]
market = run_path(str(here / "build-runtime-market-stalls.py"))["extract"]()
assert len(stalls) == len(market["transforms"]) == 34 and len({obj.data for obj in stalls}) == 1
assert {obj["race_station_m"] for obj in stalls} == {row["s"] for row in market["transforms"]}
market_basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
market_inverse = market_basis.inverted()
market_mesh = stalls[0].data
assert len(market_mesh.vertices) * 3 == len(market["points"])
assert len(market_mesh.polygons) * 3 == len(market["indices"])
for i, vertex in enumerate(market_mesh.vertices):
    x, y, z = market["points"][3*i:3*i+3]
    rgb = market["colors"][3*i:3*i+3]
    assert max(abs(a-b) for a,b in zip(vertex.co, (x,-z,y))) < .00001
    assert max(abs(a-b) for a,b in zip(market_mesh.color_attributes["AtlasColor"].data[i].color[:3], rgb)) < .00001
assert all(tuple(face.vertices) == tuple(market["indices"][3*i:3*i+3])
           for i, face in enumerate(market_mesh.polygons))
market_rows = {row["s"]: row for row in market["transforms"]}
for obj in stalls:
    row = market_rows[obj["race_station_m"]]
    assert obj["road_side"] == row["side"]
    expected = market_basis @ Matrix([row["matrix"][i::4] for i in range(4)]) @ market_inverse
    assert max(abs(a-b) for x,y in zip(obj.matrix_world,expected) for a,b in zip(x,y)) < .001
studs = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-approach-studs.blend"]
assert len(studs) == 162 and len({obj.data for obj in studs}) == 1
assert len({tuple(obj.matrix_world.translation) for obj in studs}) == 162
assert {obj.name.split(" · ")[1] for obj in studs} == {f"{s:04d} m" for s in range(96,1700,20)}
barriers = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-market-barriers.blend"]
assert len(barriers) == 5 and all("AtlasColor" in obj.data.color_attributes for obj in barriers)
source = run_path(str(here / "build-runtime-market-barriers.py"))["source"]()
expected = {part["from"]: part for part in source}
tree = kdtree.KDTree(len(rows)//2)
for i in range(0,len(rows),2):
    a,b=road.data.vertices[i:i+2]
    p=road.matrix_world @ ((a.co+b.co)/2)
    p.z=0
    tree.insert(p,i)
tree.balance()
for obj in barriers:
    record=expected[obj["race_station_m"]]
    for j,v in enumerate(obj.data.vertices):
        x,y,z=record["p"][3*j:3*j+3]
        p=obj.matrix_world @ v.co
        assert max(abs(a-b) for a,b in zip(p,(x,-z,y))) < .001
        p.z=0
        assert tree.find(p)[2]>13.4
    assert all(tuple(f.vertices)==tuple(record["i"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
hatch = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-gate-hatch.blend"]
assert len(hatch)==27 and len({obj.data for obj in hatch})==1
assert {obj["race_station_m"] for obj in hatch}==set(range(1856,2070,8))
data=run_path(str(here/"build-runtime-approach-studs.py"))["source"](True)
matrices={row["station"]: row["transform"] for row in data["matrices"]}
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
for obj in hatch:
    station = obj["race_station_m"]
    hi = next(i for i in range(2,len(rows),2) if rows[i].value>=station)
    lo = hi-2
    u = (station-rows[lo].value)/(rows[hi].value-rows[lo].value)
    a,b=road.data.vertices[lo:lo+2]
    c,d=road.data.vertices[hi:hi+2]
    left=(road.matrix_world @ a.co).lerp(road.matrix_world @ c.co,u)
    right=(road.matrix_world @ b.co).lerp(road.matrix_world @ d.co,u)
    offset=(obj.matrix_world.translation-(left+right)*.5).dot((right-left).normalized())
    assert -11.2<offset<-9.9, (station,offset)
    model=matrices[station]
    expected=basis @ Matrix([model[i::4] for i in range(4)]) @ inverse
    assert max(abs(a-b) for row,ref in zip(obj.matrix_world,expected) for a,b in zip(row,ref)) < .001
    assert obj["lateral_m"]==-10.5
plants = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-office-planting.blend"]
plan = {part["from"]: part for part in run_path(str(here / "build-runtime-market-barriers.py"))["source"](True)}
assert len(plants) == len(plan) == 14
assert sum(o.name.startswith("Office park parcel") for o in plants) == 1
for obj in plants:
    record = plan[obj["race_station_m"]]
    assert "AtlasColor" in obj.data.color_attributes
    for j,v in enumerate(obj.data.vertices):
        x,y,z=record["p"][3*j:3*j+3]
        point=obj.matrix_world @ v.co
        assert max(abs(a-b) for a,b in zip(point,(x,-z,y))) < .001
        point.z=0
        assert tree.find(point)[2]>15.7
        for component,expected in zip(obj.data.color_attributes["AtlasColor"].data[j].color,record["c"][3*j:3*j+3]):
            assert abs(component-expected)<.00001
    assert all(tuple(f.vertices)==tuple(record["i"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
assert len(runout_water) == 28 and max(runout_water) == 10220
assert len(runout_seam) >= 3 and min(runout_seam.values()) >= 2
arcades = [obj for obj in parts if obj.get("source_file")=="taipei-runtime-heritage-arcades.blend"]
tool = run_path(str(here/"build-runtime-heritage-arcades.py"))
arcade_data = tool["extract"]()
assert len(arcades) == len(arcade_data["rows"]) == 30
assert len({o.data for o in arcades}) == 2
assert sum(o["road_side"]==1 for o in arcades) == 14
open_street = [o for o in arcades if 3780 <= o["race_station_m"] < 4380]
assert len(open_street) == 11 and {o["road_side"] for o in open_street} == {-1,1}
for placed, row in zip(sorted(arcades,key=lambda o:o["race_station_m"]),sorted(arcade_data["rows"],key=lambda r:r["s"]),strict=True):
    assert abs(placed["race_station_m"]-row["s"]) < .001
    assert placed["road_side"] == row["side"]
    want = tool["matrix_for"](row["m"])
    assert max(abs(a-b) for x,y in zip(placed.matrix_world,want) for a,b in zip(x,y)) < .001
# The warm west-gate arcade keeps the shared positions and faces with its own palette.
warm_rows = {round(row["s"],3) for row in arcade_data["rows"] if row["warm"]}
assert len(warm_rows) == 1
p,f = arcade_data["p"],arcade_data["i"]
for mesh in {o.data for o in arcades}:
    warm = {round(o["race_station_m"],3) for o in arcades if o.data == mesh} == warm_rows
    c = arcade_data["warmColors" if warm else "c"]
    assert len(mesh.vertices) == len(p)//3 and len(mesh.polygons) == len(f)//3
    for j,v in enumerate(mesh.vertices):
        x,y,z = p[3*j:3*j+3]
        assert (v.co-Vector((x,-z,y))).length < .00001
        assert max(abs(a-b) for a,b in zip(mesh.color_attributes["AtlasColor"].data[j].color[:3],c[3*j:3*j+3])) < .000001
    assert all(tuple(face.vertices)==tuple(f[3*j:3*j+3]) for j,face in enumerate(mesh.polygons))
gate_plants = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-gate-planting.blend"]
gate_plan = {piece["from"]:piece for piece in run_path(str(here/"build-runtime-market-barriers.py"))["source"](gate=True)}
assert len(gate_plants) == len(gate_plan) == 9
for obj in gate_plants:
    record = gate_plan[obj["race_station_m"]]
    assert record["side"] == 1 and 1910 <= record["from"] < record["to"] <= 2154
    ink = obj.data.color_attributes["AtlasColor"].data
    assert len(ink) == len(obj.data.vertices)
    for j,v in enumerate(obj.data.vertices):
        x,y,z=record["p"][3*j:3*j+3]
        point=obj.matrix_world @ v.co
        assert max(abs(a-b) for a,b in zip(point,(x,-z,y))) < .001
        assert max(abs(a-b) for a,b in zip(ink[j].color[:3],record["c"][3*j:3*j+3])) < .000001
    assert all(tuple(f.vertices)==tuple(record["i"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
planting_source = run_path(str(here/"build-runtime-market-barriers.py"))["source"]
for kind, filename, count in [("river","taipei-runtime-river-planting.blend",45),("flowers","taipei-runtime-market-flowers.blend",5)]:
    placed = [obj for obj in parts if obj.get("source_file") == filename]
    plan = {piece["from"]:piece for piece in planting_source(model=kind)}
    assert len(placed) == len(plan) == count
    for obj in placed:
        record = plan[obj["race_station_m"]]
        ink = obj.data.color_attributes["AtlasColor"].data
        assert len(ink) == len(obj.data.vertices) == len(record["p"])//3
        for j,v in enumerate(obj.data.vertices):
            x,y,z=record["p"][3*j:3*j+3]
            assert (obj.matrix_world @ v.co - Vector((x,-z,y))).length < .001
            assert max(abs(a-b) for a,b in zip(ink[j].color[:3],record["c"][3*j:3*j+3])) < .000001
        assert all(tuple(f.vertices)==tuple(record["i"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
assert not bpy.data.libraries
ground_export = run_path(str(here/"build-runtime-daylight-ground.py"))["extract"]
for label, expected in [("daylight",2400),("market",3132),("gate",2544),("return",984),("gap",8856)]:
    paving, = (obj for obj in parts if obj.get("source_file") == f"taipei-runtime-{label}-ground.blend")
    ground = ground_export(label=="market", gate=label=="gate", return_land=label=="return", gap=label=="gap")
    ink = paving.data.color_attributes["AtlasColor"].data
    assert len(paving.data.vertices) == len(ink) == len(ground["position"])//3
    assert len(paving.data.polygons)*3 == len(ground["index"]) == expected
    for i, vert in enumerate(paving.data.vertices):
        x,y,z = ground["position"][3*i:3*i+3]
        assert (paving.matrix_world @ vert.co - Vector((x,-z,y))).length < .001
        assert max(abs(a-b) for a,b in zip(ink[i].color[:3],ground["color"][3*i:3*i+3])) < .000001
    assert all(tuple(f.vertices) == tuple(ground["index"][3*i:3*i+3]) for i,f in enumerate(paving.data.polygons))
shelters = [obj for obj in parts if obj.get("source_file") == "taipei-runtime-office-shelters.blend"]
tool = run_path(str(here / "build-runtime-office-shelters.py"))
shelter_data = tool["extract"]()
shelter_rows = {row["s"]: row for row in shelter_data["rows"]}
assert len(shelters) == len(shelter_rows) == 9
mesh, = {obj.data for obj in shelters}
for obj in shelters:
    row = shelter_rows[obj["race_station_m"]]
    assert 1000 <= row["s"] < 1700 and row["side"] == obj["road_side"]
    expected = tool["matrix_for"](row["m"])
    assert max(abs(a-b) for left, right in zip(expected, obj.matrix_world) for a,b in zip(left,right)) < .001
ink = mesh.color_attributes["AtlasColor"].data
p, c, f = (shelter_data[k] for k in ("p", "c", "i"))
assert len(mesh.vertices) == len(ink) == len(p) // 3 and len(mesh.polygons) == len(f) // 3 == 112
for j, vert in enumerate(mesh.vertices):
    x, y, z = p[3*j:3*j+3]
    assert (vert.co - Vector((x, -z, y))).length < .00001
    assert max(abs(a-b) for a,b in zip(ink[j].color[:3], c[3*j:3*j+3])) < .000001
assert all(tuple(face.vertices) == tuple(f[3*j:3*j+3]) for j, face in enumerate(mesh.polygons))
run_path(str(here/"verify-runtime-scooters.py"))
print(f"{len(parts)} Taipei placements, {len({obj.data for obj in parts})} meshes, connected quay, editable landmarks and route anchors verified")
