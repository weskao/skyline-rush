"""Verify the updated shared turf mesh, vines, and flight-island crowns."""
import ast
from pathlib import Path
from subprocess import run
import json
import bpy
from mathutils import Matrix, Vector

here=Path(__file__).resolve().parent
source="""
import {Scene} from 'three';
import {createSkyfallWorld} from './src/courses/skyfall-world.ts';
const hi=createSkyfallWorld(new Scene(),'high'), lo=createSkyfallWorld(new Scene(),'low');
const turf=w=>w.group.getObjectByName('Skyfall playable island terraces').geometry;
try{
  const g=turf(hi);
  console.log(JSON.stringify({base:turf(lo).attributes.position.count,p:[...g.attributes.position.array],
    c:[...g.attributes.color.array],f:[...g.index.array]}));
}finally{hi.dispose();lo.dispose();}
"""
data=json.loads(run(["node","--input-type=module","-e",source],cwd=here.parent.parent,
                   text=True,capture_output=True,check=True).stdout)
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="skyfall-runtime-island-strata.blend"]
assert len(parts)==116 and len({o.data for o in parts})==4
meshes={o.data for o in parts}
turf=next(mesh for mesh in meshes if mesh.name=="Island turf")
cliff=next(mesh for mesh in meshes if mesh.name=="Flight strata")
assert len(cliff.vertices)==72 and len(cliff.polygons)==140
assert len([obj for obj in parts if obj.data==cliff])==6
assert len(turf.vertices)==len(data["p"])//3!=data["base"]
assert len(turf.polygons)==len(data["f"])//3
assert len([o for o in parts if o.data==turf])==52
assert len([o for o in parts if o.name.startswith(("Approach crag · approach:0", "Approach turf cap · approach:0"))])==6
for i,v in enumerate(turf.vertices):
    x,y,z=data["p"][i*3:i*3+3]
    assert (v.co-Vector((x,-z,y))).length<.000001
    if i>=data["base"]:
        assert v.co.z<0
    assert all(abs(a-b)<.000001 for a,b in zip(turf.color_attributes["AtlasColor"].data[i].color[:3],data["c"][i*3:i*3+3]))
assert all(tuple(f.vertices)==tuple(data["f"][i*3:i*3+3]) for i,f in enumerate(turf.polygons))
assert len([o for o in scene.objects if o.get("atlas_kind")=="air_gap" and o.type=="CURVE"])==3
exporter=ast.parse((here/"build-runtime-island-strata.py").read_text())
plan_source=next(ast.literal_eval(item.value) for item in exporter.body if isinstance(item,ast.Assign)
                 and any(isinstance(key,ast.Name) and key.id=="source" for key in item.targets))
plan=json.loads(run(["node","--input-type=module","-e",plan_source],cwd=here.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
crown=next(mesh for mesh in meshes if mesh.name=="Flight crown turf")
runtime=plan["meshes"]["Flight crown turf"]
assert len([o for o in parts if o.data==crown])==6
assert len(crown.vertices)==len(turf.vertices)+240
for i,vert in enumerate(crown.vertices):
    x,y,z=runtime["position"][i*3:i*3+3]
    assert (vert.co-Vector((x,-z,y))).length<.000001
    assert all(abs(a-b)<.000001 for a,b in zip(crown.color_attributes["AtlasColor"].data[i].color[:3],runtime["colors"][i*3:i*3+3],strict=True))
assert all(tuple(f.vertices)==tuple(runtime["index"][i*3:i*3+3]) for i,f in enumerate(crown.polygons))
expected={name:row["transform"] for name,row in plan["placements"] if row["isFlight"] or row["isDescent"]}
islands={o[k]:o for o in parts for k in ("flight_bank_key","descent_outcrop_key") if k in o}
assert islands.keys()==expected.keys() and len(islands)==20
assert sum("flight_bank_key" in o for o in islands.values())==12
assert sum("descent_outcrop_key" in o for o in islands.values())==8
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
for name,obj in islands.items():
    matrix=basis @ Matrix([expected[name][i::4] for i in range(4)]) @ basis.inverted()
    assert max(abs(a-b) for x,y in zip(obj.matrix_world,matrix) for a,b in zip(x,y))<.001
# Match every native approach transform, including the six new pieces at 1.502–1.538 km.
approach = {obj.name: obj for obj in parts if obj.name.startswith(("Approach crag · ", "Approach turf cap · "))}
assert len(approach)==28
for key,row in plan["placements"]:
    if not row["isCrag"] or row["isDescent"]:
        continue
    prefix = "Approach crag" if row["name"]=="Island strata" else "Approach turf cap"
    obj=approach.pop(f"{prefix} · {key.removeprefix('Skyfall streamed chunk ')}")
    values=row["transform"]
    matrix=basis @ Matrix([values[i::4] for i in range(4)]) @ basis.inverted()
    assert max(abs(a-b) for x,y in zip(obj.matrix_world,matrix) for a,b in zip(x,y))<.001
assert not approach
assert not bpy.data.libraries
print(f"Verified {len(turf.vertices)-data['base']} exact vine vertices on 52 linked ground turf instances, six exact flight crowns, 12 flight-bank transforms, 8 descent counterparts, and 28 exact approach transforms.")
