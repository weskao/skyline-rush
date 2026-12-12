"""Verify the updated shared turf mesh and its downward vine geometry."""
from pathlib import Path
from subprocess import run
import json
import bpy
from mathutils import Vector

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
assert len(parts)==90 and len({o.data for o in parts})==2
meshes={o.data for o in parts}
turf=next(mesh for mesh in meshes if mesh.name=="Island turf")
assert len(turf.vertices)==len(data["p"])//3!=data["base"]
assert len(turf.polygons)==len(data["f"])//3
assert len([o for o in parts if o.data==turf])==45
assert len([o for o in parts if o.name.startswith(("Approach crag · approach:0", "Approach turf cap · approach:0"))])==6
for i,v in enumerate(turf.vertices):
    x,y,z=data["p"][i*3:i*3+3]
    assert (v.co-Vector((x,-z,y))).length<.000001
    if i>=data["base"]:
        assert v.co.z<0
    assert all(abs(a-b)<.000001 for a,b in zip(turf.color_attributes["AtlasColor"].data[i].color[:3],data["c"][i*3:i*3+3]))
assert all(tuple(f.vertices)==tuple(data["f"][i*3:i*3+3]) for i,f in enumerate(turf.polygons))
assert len([o for o in scene.objects if o.get("atlas_kind")=="air_gap" and o.type=="CURVE"])==3
assert not bpy.data.libraries
print(f"Verified {len(turf.vertices)-data['base']} exact vine vertices on the 45 linked high-tier turf instances.")
