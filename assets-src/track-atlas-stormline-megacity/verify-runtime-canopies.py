"""Match every native shelter placement and tint to the installed race representation."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
tools=run_path(str(here/"build-runtime-canopies.py"))
data=tools["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="stormline-runtime-canopies.blend"]
assert len(parts)==len(data["poses"])==88
assert len({o.data for o in parts})==1
index={(o["race_edge_id"],o["edge_station_m"],o["shelter_part"]):o for o in parts}
assert len(index)==88
for row in data["poses"]:
    obj=index[row["edge"],row["station"],row["part"]]
    assert all(abs(a-b)<.000001 for a,b in zip(obj.color,row["rgb"]))
    target=tools["matrix_for"](row["matrix"])
    assert max(abs(a-b) for r,s in zip(obj.matrix_world,target) for a,b in zip(r,s))<.001
mesh=parts[0].data
p,f=(data["prototype"][k] for k in ("pos","index"))
assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(f)//3
for i,v in enumerate(mesh.vertices):
    x,y,z=p[i*3:i*3+3]
    assert (v.co-Vector((x,-z,y))).length<.000001
assert all(tuple(face.vertices)==tuple(f[i*3:i*3+3]) for i,face in enumerate(mesh.polygons))
assert not bpy.data.libraries
print("Verified 88 exact native pieces for eight Stormline rain shelters using one mesh.")
