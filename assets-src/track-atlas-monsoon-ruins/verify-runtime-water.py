"""Verify portable water geometry and its transforms against the current game."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
f=run_path(str(HERE/"build-runtime-water.py"))
expected=f["extract"]()
parts={o["runtime_water_key"]:o for o in bpy.context.scene.objects if o.get("source_file")=="monsoon-runtime-water.blend"}
assert len(parts)==len(expected)
for r in expected:
    obj=parts[r["key"]]
    mesh=obj.data
    p,i=r["pts"],r["faces"]
    assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(i)//3
    assert all(tuple(po.vertices)==tuple(i[3*j:3*j+3]) for j,po in enumerate(mesh.polygons))
    for j,v in enumerate(mesh.vertices):
        x,y,z=p[3*j:3*j+3]
        assert (v.co-Vector((x,-z,y))).length<.00001
    if r["uv"]:
        u=mesh.uv_layers["RuntimeUV"]
        for loop in mesh.loops:
            j=2*loop.vertex_index
            assert (u.data[loop.index].uv-Vector(r["uv"][j:j+2])).length<.00001
    t=f["transform"](r["world"])
    assert max(abs(a-b) for col,target in zip(obj.matrix_world,t) for a,b in zip(col,target))<.00025
puddles=[o for o in parts.values() if o["runtime_water_kind"]=="monsoon-rain-reflective-puddle"]
assert puddles and len({o.data for o in puddles})==1
assert len({o.data.materials[0] for o in parts.values()})==1
print(f"Verified {len(parts)} exact river/puddle placements; all puddles share one mesh.")
