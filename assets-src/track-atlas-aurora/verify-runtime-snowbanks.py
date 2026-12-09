"""Verify native roadside snow positions and shared prototype against the race kit."""
from pathlib import Path
from subprocess import run
import json
import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
source="""
import {Matrix4,Scene} from 'three';
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {createClassicTrackScenery} from './src/classic-track-scenery.ts';
const scene=new Scene(),scenery=createClassicTrackScenery(scene),route=classicRoadRoute('aurora');
const kit=scenery.groups.aurora.children[3], matrix=new Matrix4(), computed={};
for(const d of Array.from({length:133},(_,i)=>2040+i*60)){
 if(d>=10020)break;
 scenery.update('aurora',route,d,'medium');scenery.update('aurora',route,d,'low');
 kit.getMatrixAt(2,matrix);
 if(matrix.elements[13]>-800)computed[d]=matrix.toArray();
}
const g=kit.geometry;
console.log(JSON.stringify({computed,colors:[...g.attributes.color.array],indices:[...g.index.array],
  positions:[...g.attributes.position.array],tint:kit.material.color.toArray()}));
scenery.dispose();
"""
data=json.loads(run(["node","--input-type=module","-e",source],cwd=here.parent.parent,
                   check=True,capture_output=True,text=True).stdout)
objects=[o for o in bpy.context.scene.objects if o.get("source_file")=="aurora-runtime-snowbanks.blend"]
assert len(objects)==len(data["computed"])
assert len({obj.data for obj in objects})==1
assert {obj["race_station_m"] for obj in objects}=={int(k) for k in data["computed"]}
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
for obj in objects:
    m=data["computed"][str(obj["race_station_m"])]
    expected=basis@Matrix([m[i::4] for i in range(4)])@inverse
    assert max(abs(a-b) for row,r in zip(obj.matrix_world,expected) for a,b in zip(row,r))<.001
p,c,f=(data[k] for k in ("positions","colors","indices"))
mesh=objects[0].data
assert len(mesh.vertices)==len(c)//3==len(p)//3 and len(mesh.polygons)==len(f)//3
tint=data["tint"]
for i,v in enumerate(mesh.vertices):
    x,y,z=p[i*3:i*3+3]
    assert max(abs(a-b) for a,b in zip(v.co,(x,-z,y)))<.000001
    rgb=mesh.color_attributes["AtlasColor"].data[i].color[:3]
    assert all(abs(rgb[k]-c[i*3+k]*tint[k])<.000001 for k in range(3))
assert all(tuple(face.vertices)==tuple(f[i*3:i*3+3]) for i,face in enumerate(mesh.polygons))
assert not bpy.data.libraries
print(f"Verified exact world transforms and original shared Aurora snowbank mesh for {len(objects)} new placements.")
