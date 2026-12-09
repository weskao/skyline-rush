"""Check the exact 13 Taipei boulevard palm poses, shared geometry and color."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Matrix,Vector

p=Path(__file__).resolve().parent
source=run_path(str(p/"build-runtime-boulevard-palms.py"))["extract"]()
parts=[o for o in bpy.context.scene.objects if o.get("source_file")=="taipei-runtime-boulevard-palms.blend"]
assert len(parts)==len(source["transforms"])==13
assert len({o.data for o in parts})==1
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
keys={obj.name:obj for obj in parts}
for row in source["transforms"]:
    o=keys[f"Taipei boulevard palm · {row['s']:.1f} m"]
    m=basis@Matrix([row["matrix"][i::4] for i in range(4)])@basis.inverted()
    assert row["side"]==1 and 116<=row["s"]<1700
    assert max(abs(a-b) for x,y in zip(o.matrix_world,m) for a,b in zip(x,y))<.001
mesh=parts[0].data
raw,faces,col=[source[k] for k in ("points","indices","colors")]
colors=mesh.color_attributes["AtlasColor"].data
assert len(mesh.vertices)==len(raw)//3 and len(mesh.polygons)==len(faces)//3==204
for i,v in enumerate(mesh.vertices):
    x,y,z=raw[3*i:3*i+3]
    assert (v.co-Vector((x,-z,y))).length<.00001
    assert max(abs(a-b) for a,b in zip(colors[i].color[:3],col[3*i:3*i+3]))<.00001
assert all(tuple(f.vertices)==tuple(faces[3*i:3*i+3]) for i,f in enumerate(mesh.polygons))
print("Verified thirteen actual Taipei palm placements and 204 shared triangles.")
