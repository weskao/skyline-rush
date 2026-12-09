"""Compare the two rail lines and their exact panels with the streamed game."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
f=run_path(str(here/"build-runtime-docking-rails.py"))
source=f["extract"]()
panels=[o for o in bpy.context.scene.objects if o.get("source_file")=="cosmic-runtime-docking-rails.blend"]
assert len(panels)==len(source["instances"])==520
assert len({o.data for o in panels})==1
index={(o["runtime_chunk_m"],o["runtime_instance"]):o for o in panels}
assert len(index)==len(panels)
for row in source["instances"]:
    obj=index[row["chunk"],row["instance"]]
    want=f["matrix_for"](row["matrix"])
    assert max(abs(a-b) for x,y in zip(obj.matrix_world,want) for a,b in zip(x,y))<.001
mesh=panels[0].data
p,c,i=(source["prototype"][k] for k in ("xyz","color","index"))
assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(i)//3
ink=mesh.color_attributes["AtlasColor"].data
for j,v in enumerate(mesh.vertices):
    x,y,z=p[3*j:3*j+3]
    assert (v.co-Vector((x,-z,y))).length<.00001
    assert max(abs(a-b) for a,b in zip(ink[j].color[:3],c[3*j:3*j+3]))<.000001
assert all(tuple(face.vertices)==tuple(i[3*j:3*j+3]) for j,face in enumerate(mesh.polygons))
assert not bpy.data.libraries
print("Verified 520 world-positioned docking panels on a single shared mesh.")
