"""Verify the orbital panels, native tunnel section joins and positioned gate."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Matrix, Vector

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "cosmic-route-layout.blend"))
scene = bpy.context.scene
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
branch, = (obj for obj in scene.objects if obj.get("atlas_kind") == "air_corridor")
assert scene["race_length_m"] == 10000 and (road["from_m"], road["to_m"]) == (0, 10220)
assert (branch["from_m"], branch["to_m"]) == (3000, 3500)
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len({obj.data for obj in parts}) == 18
gate = [obj for obj in parts if obj.get("source_file") == "cosmic-runtime-flight-gate.blend"]
anchor, = {obj.parent for obj in gate}
assert len(gate) == 44 and anchor["race_station_m"] == 4248 and abs(anchor.scale.x - .98) < .0001
route_points = road.data.attributes["RaceStationM"].data
ix = min(range(0, len(route_points), 2), key=lambda i: abs(route_points[i].value - anchor["race_station_m"]))
a, b = road.data.vertices[ix:ix + 2]
mid = road.matrix_world @ ((a.co + b.co) / 2)
assert abs((anchor.location - mid).dot((b.co-a.co).normalized()) - 72) < .25
shell = [obj for obj in parts if obj.get("source_file") == "cosmic-orbital-shell.blend"]
assert len({obj.data for obj in shell}) == 1
shell_source = run_path(str(here / "build-orbital-shell.py"))["extract"]()
assert len(shell) == len(shell_source["instances"]) and 132 <= len(shell) <= 145
assert len(parts) - len(shell) == 1557
assert {1080,1200,1320} <= {row["chunk"] * 120 for row in shell_source["instances"]}
shell_basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
shell_inverse = shell_basis.inverted()
for obj,row in zip(sorted(shell,key=lambda o:int(o.name.split(" · ")[2].split(".")[0])),
                   shell_source["instances"],strict=True):
    values=row["matrix"]
    m=Matrix(tuple(tuple(values[column*4+line] for column in range(4)) for line in range(4)))
    expected=shell_basis @ m @ shell_inverse
    assert max(abs(a-b) for x,y in zip(obj.matrix_world,expected) for a,b in zip(x,y)) < .001
shell_mesh=shell[0].data
shell_points,shell_faces=(shell_source[key] for key in ("p","f"))
assert len(shell_mesh.vertices)==len(shell_points)//3 and len(shell_mesh.polygons)==len(shell_faces)//3
for i,vertex in enumerate(shell_mesh.vertices):
    x,y,z=shell_points[3*i:3*i+3]
    assert (vertex.co-Vector((x,-z,y))).length < .00001
assert all(tuple(face.vertices)==tuple(shell_faces[3*j:3*j+3]) for j,face in enumerate(shell_mesh.polygons))
hyperdrive = [obj for obj in parts if obj.get("source_file") == "cosmic-runtime-hyperdrive.blend"]
assert len(hyperdrive) == 4
rows = run_path(str(here / "build-runtime-hyperdrive.py"))["extract"]()
expected = {f'Hyperdrive · {row["from"]}–{row["to"]} m': row for row in rows}
marked = 0
for obj in hyperdrive:
    row = expected[obj.name]
    mesh = obj.data
    uv = mesh.uv_layers["AtlasPanelUV"]
    assert any(loop.uv.x > 1 for loop in uv.data)
    assert any(loop.uv.x == 0 and loop.uv.y == 0 for loop in uv.data)
    nodes = mesh.materials[0].node_tree.nodes
    assert any(node.type == "UVMAP" and node.uv_map == "AtlasPanelUV" for node in nodes)
    assert any(node.label == "Hyperdrive lower bay · static joints" for node in nodes)
    for loop in mesh.loops:
        index = loop.vertex_index * 2
        want = row["panelUv"][index:index+2]
        assert max(abs(a-b) for a,b in zip(uv.data[loop.index].uv, want)) < .000001
        marked += want[0] < -.5
    assert len(mesh.vertices) == len(row["positions"]) // 3
    assert len(mesh.polygons) == len(row["indices"]) // 3
    origin = Vector((row["positions"][0], -row["positions"][2], row["positions"][1]))
    for i, vertex in enumerate(mesh.vertices):
        x,y,z = row["positions"][3*i:3*i+3]
        assert (vertex.co - (Vector((x,-z,y))-origin)).length < .0006
        c = mesh.color_attributes["AtlasColor"].data[i].color
        assert max(abs(a-b) for a,b in zip(c[:3], row["colors"][3*i:3*i+3])) < .000001
    for i, face in enumerate(mesh.polygons):
        assert tuple(face.vertices) == tuple(row["indices"][3*i:3*i+3])
assert marked == 696
runs = sorted(obj.name.split(" · ")[1] for obj in parts if obj.name.startswith("Hyperdrive · "))
assert runs == ["5060–5160 m", "5160–5280 m", "5280–5400 m", "5400–5500 m"]
supports = [obj for obj in parts if obj.get("source_file") == "cosmic-runtime-open-deck.blend"]
assert len(supports) == 48 and len({obj.data for obj in supports}) == 1
assert all(not 7250 <= obj["race_station_m"] < 7700 for obj in supports)
assert {obj["race_station_m"] for obj in supports} == set(range(5536,6480,53)) | set(range(6480,7250,53)) | set(range(7760,8520,53))
rails = [o for o in parts if o.get("source_file") == "cosmic-runtime-docking-rails.blend"]
assert len(rails) == 520 and len({o.data for o in rails}) == 1
assert {o["runtime_chunk_m"] for o in rails} == set(range(8520,11640,120))
docking = [obj for obj in parts if obj.get("source_file") == "cosmic-docking-frames.blend"]
assert len(docking) == 2 and len({obj.data for obj in docking}) == 1
mesh = docking[0].data
assert min(v.co.y for v in mesh.vertices) < -24 and max(v.co.y for v in mesh.vertices) > 24
assert min(v.co.x for v in mesh.vertices) > -28 and max(v.co.x for v in mesh.vertices) > 32
assert len(mesh.color_attributes["AtlasColor"].data) == len(mesh.vertices)
runtime = run_path(str(here / "build-docking-frames.py"))["extract"]()
v, c, f = (runtime[k] for k in ("p", "c", "f"))
assert len(mesh.vertices) == len(v) // 3 <= 570 and len(mesh.polygons) == len(f) // 3
assert 34 < max(point.co.z for point in mesh.vertices) < 36
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse = basis.inverted()
gantry, = (obj for obj in parts if obj.get("source_file") == "cosmic-runtime-gantry-platform.blend")
gantry_source=run_path(str(here / "build-gantry-platform.py"))["extract"]()
gm, = gantry_source["instances"]
g_matrix=Matrix(tuple(tuple(gm[column*4+row] for column in range(4)) for row in range(4)))
assert max(abs(a-b) for x,y in zip(gantry.matrix_world,basis@g_matrix@inverse) for a,b in zip(x,y)) < .001
gp,gf=(gantry_source[k] for k in ("p","f"))
assert len(gantry.data.vertices)==len(gp)//3<=480 and len(gantry.data.polygons)==len(gf)//3<=240
for i,vertex in enumerate(gantry.data.vertices):
    x,y,z=gp[3*i:3*i+3]
    assert (vertex.co-Vector((x,-z,y))).length < .00001
assert all(tuple(face.vertices)==tuple(gf[3*j:3*j+3]) for j,face in enumerate(gantry.data.polygons))

for placed, values in zip(sorted(docking,key=lambda o:o.name),runtime["instances"],strict=True):
    m = Matrix(tuple(tuple(values[column*4+row] for column in range(4)) for row in range(4)))
    want = basis @ m @ inverse
    assert max(abs(a-b) for x,y in zip(placed.matrix_world,want) for a,b in zip(x,y)) < .001
for j, point in enumerate(mesh.vertices):
    x,y,z = v[3*j:3*j+3]
    assert (point.co-Vector((x,-z,y))).length < .00001
    assert max(abs(a-b) for a,b in zip(mesh.color_attributes["AtlasColor"].data[j].color[:3],c[3*j:3*j+3])) < .000001
assert all(tuple(face.vertices)==tuple(f[3*j:3*j+3]) for j,face in enumerate(mesh.polygons))
curbs = [obj for obj in parts if obj.get("source_file")=="cosmic-runtime-open-curbs.blend"]
source = run_path(str(here / "build-runtime-open-curbs.py"))
layout = source["extract"]()
assert len(curbs) == len(layout["instances"]) == 918
assert len({obj.data for obj in curbs}) == 1
curb_map = {(obj["race_station_m"],obj["runtime_side"]):obj for obj in curbs}
stations = (*range(1082,2772,12), *range(3626,4920,12),
            *range(5546,7250,12), *range(7706,8520,12))
assert set(curb_map) == {(s,side) for s in stations for side in (-1,1)}
assert sum(s >= 5536 for s,side in curb_map) == 420
for row in layout["instances"]:
    placed = curb_map[row["s"],row["side"]]
    want = source["matrix_for"](row["m"])
    assert max(abs(a-b) for x,y in zip(placed.matrix_world,want) for a,b in zip(x,y)) < .001
    assert not 7250 <= row["s"] < 7700
    assert abs(placed.scale.x-2.5) < .001 and abs(placed.scale.y-12) < .001
    assert .42 < placed.scale.z <= 1.281
curb_mesh = curbs[0].data
vp,fp = (layout["prototype"][k] for k in ("p","f"))
assert len(curb_mesh.vertices) == len(vp)//3 and len(curb_mesh.polygons) == len(fp)//3
for i,point in enumerate(curb_mesh.vertices):
    x,y,z = vp[3*i:3*i+3]
    assert (point.co-Vector((x,-z,y))).length < .00001
assert all(tuple(face.vertices)==tuple(fp[3*i:3*i+3]) for i,face in enumerate(curb_mesh.polygons))
assert not bpy.data.libraries
guide_tool=run_path(str(Path(__file__).with_name("build-runtime-flight-guides.py")))
guide_data=guide_tool["extract"]()
guides=[o for o in parts if o.get("source_file")=="cosmic-runtime-flight-guides.blend"]
assert len(guides)==len(guide_data)==20 and len({g.data for g in guides})==1
guide_order=sorted(guides,key=lambda g:(g["race_station_m"],g["lane_m"]))
for guide,ref in zip(guide_order,sorted(guide_data,key=lambda r:(r["s"],r["lane"])),strict=True):
    assert abs(guide["race_station_m"]-ref["s"])<.001 and abs(guide["lane_m"]-ref["lane"])<.001
    matrix=guide_tool["matrix_for"](ref["m"])
    assert max(abs(a-b) for x,y in zip(guide.matrix_world,matrix) for a,b in zip(x,y))<.001
assert not bpy.data.libraries
print(f"{len(parts)} Cosmic scenery placements, {len({o.data for o in parts})} editable meshes; 520 docking panels and 20 flight guides")
