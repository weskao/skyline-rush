"""Compare the portable Dune terrain, including existing dressed tiles, with the runtime grid."""
import json
from pathlib import Path
from subprocess import run
from runpy import run_path

import bpy
from mathutils import Vector

folder=Path(__file__).resolve().parent
source="""
import {createDuneTerrain} from './src/courses/dune-tempest-terrain.ts';
const terrain=createDuneTerrain();
try{
 const mesh=terrain.group.children.find(o=>o.position.x===288&&o.position.z===-5856);
 const snapshot=o=>({
  x:o.position.x,z:o.position.z,
  pts:[...o.geometry.attributes.position.array], faces:[...o.geometry.index.array],
  rgb:[...o.geometry.attributes.color.array].map((x,i)=>x*o.material.color.toArray()[i%3])
 });
 const rows=terrain.group.children.map(snapshot);
 terrain.update(100,-5734,'high',{edgeId:'stone-ring-outlet',localS:521.383088});
 // Compare only this editable crown with the finite High edit.
 // All other native terrain collections store the original world grid.
 const i=rows.findIndex(o=>o.x===288&&o.z===-5856);
 if(i<0||!mesh)throw Error('Missing exact sheltered basin terrain tile');
 rows[i]=snapshot(mesh);
 console.log(JSON.stringify(rows));
}finally{terrain.dispose();}
"""
rows=json.loads(run(["node","--input-type=module","-e",source],cwd=folder.parent.parent,
                    capture_output=True,text=True,check=True).stdout)
terrain={"dune-tempest-runtime-dust-front.blend","dune-tempest-runtime-basin-outcrops.blend",
         "dune-tempest-runtime-descent-scour.blend","dune-tempest-runtime-terrain.blend"}
objects=[o for o in bpy.context.scene.objects if o.get("source_file") in terrain]
at={(o.location.x,-o.location.y):o for o in objects}
assert len(rows)==len(objects)==len(at)==205
for row in rows:
    obj=at[row["x"],row["z"]]
    mesh=obj.data
    p,c,i=(row[k] for k in ("pts","rgb","faces"))
    assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(i)//3
    colors=mesh.color_attributes["AtlasColor"].data
    for j,v in enumerate(mesh.vertices):
        x,y,z=p[3*j:3*j+3]
        assert (v.co-Vector((x,-z,y))).length<.0001
        assert max(abs(a-b) for a,b in zip(colors[j].color[:3],c[3*j:3*j+3]))<.000001
    assert all(tuple(f.vertices)==tuple(i[3*k:3*k+3]) for k,f in enumerate(mesh.polygons))
assert sum(o["source_file"]=="dune-tempest-runtime-terrain.blend" for o in objects)==103
assert not bpy.data.libraries
print("Verified the exact, nonduplicated 205-tile Dune terrain.")

talus=run_path(str(folder/"build-runtime-basin-talus.py"))
placed=[o for o in bpy.context.scene.objects if o.get("source_file")==talus["FILE"]]
data=talus["extract"]()
talus["verify_placed"](placed,data)
bpy.ops.wm.open_mainfile(filepath=str(folder/talus["FILE"]))
talus["verify_placed"](list(bpy.data.objects),data)
print("Verified 52 exact linked sandstone pieces in the standalone and complete layouts.")
