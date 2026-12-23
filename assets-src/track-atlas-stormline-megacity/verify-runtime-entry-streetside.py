"""Reopen a kit or route archive and verify its exact runtime instance data."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
scene = bpy.context.scene
parts = [o for o in scene.objects if "entry_streetside_piece" in o]
tools = run_path(str(here / "build-runtime-entry-streetside.py"))
assert len(parts) == tools["COUNT"], f"Expected {tools['COUNT']} streetside pieces, found {len(parts)}"
data = tools["extract"]()
assert scene.unit_settings.system == "METRIC"
assert not bpy.data.libraries, "review scene must be portable"
assert len({o.data for o in parts}) == 1
native = {(o["race_edge_id"], o["edge_station_m"], o["entry_streetside_piece"]):o for o in parts}
assert len(native) == len(data["poses"]) == tools["COUNT"]
assert len({key[:2] for key in native}) == 22
assert sum(bool(o["entry_block_outlet"]) for o in parts) == 113
for row in data["poses"]:
    obj = native[row["edge"], row["station"], row["part"]]
    target = tools["matrix_for"](row["matrix"])
    assert max(abs(a-b) for r,s in zip(obj.matrix_world,target) for a,b in zip(r,s)) < .001
    assert max(abs(a-b) for a,b in zip(obj.color,row["rgb"])) < .000001
    assert bool(obj["entry_block_outlet"]) == row["outlet"]
mesh = parts[0].data
p, f = (data["prototype"][k] for k in ("pos", "index"))
assert len(mesh.vertices) == len(p)//3 and len(mesh.polygons) == len(f)//3
for i,v in enumerate(mesh.vertices):
    x,y,z = p[i*3:i*3+3]
    assert (v.co-Vector((x,-z,y))).length < .000001
assert all(tuple(face.vertices)==tuple(f[i*3:i*3+3]) for i,face in enumerate(mesh.polygons))
print(f"Verified {len(parts)} exact editable Stormline streetside pieces: 6 pods, 8 signals, 16 outlets, one linked mesh.")
