"""Match the portable tower shell positions to the game's actual instances."""
import ast
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix, Vector

here=Path(__file__).resolve().parent
tree=ast.parse((here/"build-runtime-city-skyline.py").read_text())
export=next(ast.literal_eval(item.value) for item in tree.body if isinstance(item,ast.Assign)
            and any(isinstance(target,ast.Name) and target.id=="SOURCE" for target in item.targets))
data=json.loads(run(["node","--input-type=module","-e",export],cwd=here.parent.parent,
                    capture_output=True,text=True,check=True).stdout)
rows=data["placements"]
towers={o.name:o for o in bpy.context.scene.objects if o.get("source_file")=="stormline-runtime-skyline.blend"}
assert len(rows)==len(towers)==339
mesh,={o.data for o in towers.values()}
prototype=data["prototype"]
assert len(mesh.vertices)*3==len(prototype["xyz"])
assert len(mesh.polygons)*3==len(prototype["index"])
for i,v in enumerate(mesh.vertices):
    x,y,z=prototype["xyz"][i*3:i*3+3]
    assert (v.co-Vector((x,-z,y))).length<.00001
for i,face in enumerate(mesh.polygons):
    assert tuple(face.vertices)==tuple(prototype["index"][i*3:i*3+3])
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
for i,row in enumerate(rows,1):
    obj=towers[f"Skyline · {row['edge']} · {i:03d}"]
    expected=basis@Matrix([row["matrix"][n::4] for n in range(4)])@basis.inverted()
    assert max(abs(v-w) for a,b in zip(obj.matrix_world,expected) for v,w in zip(a,b))<.001
    assert max(abs(v-w) for v,w in zip(obj.color[:3],row["base"]))<.00001
    assert obj["facade_columns"]==row["cols"] and obj["facade_floors"]==row["floors"]
    assert abs(obj["facade_seed"]-row["seed"])<.00001
print(f"Verified all {len(rows)} exact world-positioned tower shells and one shared facade mesh.")
