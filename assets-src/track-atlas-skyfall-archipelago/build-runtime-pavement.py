"""Archive exact Skyfall banked pavement, flight markings and visible finish runway."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
SOURCE="""
import {Matrix4,Scene} from 'three';
import {createSkyfallWorld} from './src/courses/skyfall-world.ts';
import {SKYFALL_COURSE,getSkyfallEdgeLength} from './src/courses/skyfall-archipelago.ts';
const scene=new Scene(),race=createSkyfallWorld(scene,'medium'),rows=[];
const tmp=new Matrix4(),full=new Matrix4(),seen=new Map();
const foci=SKYFALL_COURSE.edges.flatMap(e=>{
 const n=getSkyfallEdgeLength(e.id);
 return [...Array.from({length:Math.ceil(n/100)},(_,i)=>({edgeId:e.id,localS:i*100})),{edgeId:e.id,localS:n}];
});
try{
 race.setFocus(foci); scene.updateMatrixWorld(true);
 race.group.traverse(o=>{
  if(!o.isMesh)return;
  const arch=o.parent.name==='Skyfall giant stone sky ring';
  const road=o.name.endsWith('banked playable road'),landing=o.name.endsWith('landing approach markings');
  if(!arch&&!road&&!landing&&!o.name.startsWith('road-runout-'))return;
  const kind=arch?'sky-ring':road?'road':landing?'landing-guides':o.name;
  const k=o.parent.name+'|'+o.name,ordinal=seen.get(k)??0;seen.set(k,ordinal+1);
  const g=o.geometry,m=o.material,positions=g.attributes.position;
  if(!positions.count)return;
  const transforms=o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{
   o.getMatrixAt(i,tmp);return full.multiplyMatrices(o.matrixWorld,tmp).toArray();
  }):[o.matrixWorld.toArray()];
  rows.push({key:k+'|'+ordinal,kind,points:[...positions.array],indices:g.index?[...g.index.array]:Array.from({length:positions.count},(_,i)=>i),
   uv:g.attributes.uv?[...g.attributes.uv.array]:null,transforms,rgb:m.color.toArray(),roughness:m.roughness??.94,
   metal:m.metalness??0,alpha:m.opacity,emissive:m.emissive?.toArray(),glow:m.emissiveIntensity??0});
 });
}finally{race.dispose();}
console.log(JSON.stringify(rows));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def model_transform(values):
    return BASIS @ Matrix([values[i::4] for i in range(4)]) @ BASIS.inverted()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/courses/skyfall-world.ts"
    scene["runtime_scope"]="Exact banked ribbons, solid approach pads and finish runway; flight gaps remain open."
    kinds={}
    for row in extract():
        p,idx=row["points"],row["indices"]
        tile=bpy.data.meshes.new(row["key"])
        tile.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(idx[::3],idx[1::3],idx[2::3])))
        assert not tile.validate(),row["key"]
        tile.update()
        if row["uv"]:
            uv=tile.uv_layers.new(name="RuntimeUV")
            for loop in tile.loops:
                k=2*loop.vertex_index
                uv.data[loop.index].uv=row["uv"][k:k+2]
        kind=row["kind"]
        shade_key=(kind,tuple(row["rgb"]))
        if shade_key not in kinds:
            mat=bpy.data.materials.new(f"Skyfall {kind} · native base")
            mat.diffuse_color=(*row["rgb"],row["alpha"])
            mat.use_nodes=True
            shader=mat.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value=(*row["rgb"],1)
            shader.inputs["Alpha"].default_value=row["alpha"]
            shader.inputs["Roughness"].default_value=row["roughness"]
            shader.inputs["Metallic"].default_value=row["metal"]
            if row.get("emissive"):
                shader.inputs["Emission Color"].default_value=(*row["emissive"],1)
                shader.inputs["Emission Strength"].default_value=row["glow"]
            kinds[shade_key]=mat
        tile.materials.append(kinds[shade_key])
        for i,values in enumerate(row["transforms"]):
            obj=bpy.data.objects.new(f"{row['key']} · {i+1}",tile)
            obj["runtime_pavement_key"],obj["runtime_pavement_index"],obj["runtime_kind"]=row["key"],i,kind
            scene.collection.objects.link(obj)
            obj.matrix_world=model_transform(values)
    # Both runout rails are identical source boxes, so link their mesh too.
    rails=[o for o in scene.objects if o["runtime_kind"]=="road-runout-rail"]
    assert len(rails)==2
    unlinked=rails[1].data
    rails[1].data=rails[0].data
    bpy.data.meshes.remove(unlinked)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"skyfall-runtime-pavement.blend"),compress=True)
    print(len(scene.objects),"placements,",len(bpy.data.meshes),"editable meshes",{
        t:sum(o["runtime_kind"]==t for o in scene.objects) for t in sorted({k[0] for k in kinds})})


if __name__=="__main__":
    build()
