"""Compare Blender transforms, vertices and triangle order for each real Dune arch."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
f=run_path(str(here/"build-runtime-arches.py"))
rows=f["extract"]()
parts={o["runtime_arch_key"]:o for o in bpy.context.scene.objects if o.get("source_file")=="dune-tempest-runtime-arches.blend"}
assert len(parts)==len(rows)==4
for row in rows:
    obj=parts[row["id"]]
    assert obj["runtime_arch_edge"]==row["edgeId"]
    assert abs(obj["runtime_arch_local_m"]-row["s"])<.0001
    matrix=f["fixed"](row["transform"])
    assert max(abs(a-b) for col,target in zip(obj.matrix_world,matrix) for a,b in zip(col,target))<.001
    p,i=row["positions"],row["indices"]
    g=obj.data
    assert len(g.vertices)==len(p)//3 and len(g.polygons)==len(i)//3
    for j,v in enumerate(g.vertices):
        x,y,z=p[3*j:3*j+3]
        assert (v.co-Vector((x,-z,y))).length<.0001
    assert all(tuple(face.vertices)==tuple(i[3*j:3*j+3]) for j,face in enumerate(g.polygons))
    assert not any(p.use_smooth for p in g.polygons)
assert len({o.data.materials[0] for o in parts.values()})==1
print("Verified four exact editable arches and shared stone material.")
