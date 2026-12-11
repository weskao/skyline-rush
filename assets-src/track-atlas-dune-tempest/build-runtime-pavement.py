"""Archive exact Dune road/shoulder pieces, open flight pads and 680 m runout."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
SOURCE="""
import {Color,Group,Matrix4} from 'three';
import {routeLength,sampleRoute} from './src/course-route-frame.ts';
import {PLAYABLE_COURSE_GRAPH as graph} from './src/courses/dune-tempest-runtime-adapter.ts';
import {createDuneTempestVisualChunk} from './src/courses/dune-tempest-chunk.ts';
import {createRoadRunout} from './src/road-runout.ts';
import {DUNE_CHUNK_METRES,DUNE_FINISH_RUNOUT_METRES} from './src/course-race-scene.ts';
const scene=new Group(), rows=[], length=id=>routeLength(graph,id);
const tmp=new Matrix4(), world=new Matrix4(), sand=new Color(0xb77b49).toArray();
function append(o,key,edge,kind,partFrom,partTo){
  const m=o.material,g=o.geometry;
  const count=g.userData.barrierVertexBase??g.attributes.position.count;
  const indices=[];
  for(let i=0;i<g.index.count;i+=3){
    const tri=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
    if(tri.every(j=>j<count))indices.push(...tri);
    else if(tri.some(j=>j<count))throw Error('Part crosses into the existing exact barrier archive');
  }
  o.updateWorldMatrix(true,false);
  const transforms=o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{
    o.getMatrixAt(i,tmp);return world.multiplyMatrices(o.matrixWorld,tmp).toArray();
  }):[o.matrixWorld.toArray()];
  const points=[...g.attributes.position.array.slice(0,count*3)];
  // The road archive has flat sand here. Only the separate marker archive owns the new vertices.
  const tint=g.userData.basinMarkers ? sand : m.color.toArray();
  const colors=g.attributes.color&&!g.userData.basinMarkers?[...g.attributes.color.array.slice(0,count*3)].map((x,i)=>x*tint[i%3]):null;
  const uv=g.attributes.uv?[...g.attributes.uv.array.slice(0,count*2)]:null;
  rows.push({key,kind,edge,partFrom,partTo,points,indices,uv,colors,transforms,
    rgb:tint,roughness:m.roughness??.95,metal:m.metalness??0,alpha:m.opacity,emissive:m.emissive?.toArray(),glow:m.emissiveIntensity??0});
}
for(const edge of graph.edges){
  const len=length(edge.id);
  for(let from=0;from<len;from+=DUNE_CHUNK_METRES){
    const to=Math.min(len,from+DUNE_CHUNK_METRES);
    const c=createDuneTempestVisualChunk(scene,edge.id,from,to,length,(id,s)=>sampleRoute(graph,id,s),'medium');
    try{
      ['Dune road','Dune shoulder'].forEach(name=>{
        const found=c.group.children.filter(o=>o.name===name);
        found.forEach((o,j)=>append(o,[edge.id,from,name,j].join('|'),edge.id,name,from,to));
      });
    }finally{c.dispose();}
  }
}
const last=graph.groundRoute.at(-1), end=sampleRoute(graph,last,length(last));
const run=createRoadRunout(end,{width:end.width,length:DUNE_FINISH_RUNOUT_METRES,
  road:{color:0xab7546,roughness:1},rail:0x966047,mark:0xe5d3a8,bed:0xb77b49});
try{
 run.group.children.forEach((o,i)=>append(o,'finish|'+o.name+'|'+i,'finish-runout',o.name,0,DUNE_FINISH_RUNOUT_METRES));
}finally{run.dispose();}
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
    scene["runtime_source"]="src/course-race-scene.ts"
    scene["runtime_scope"]="Real Dune race ribbons, solid flight pads only, material UVs and visible finish runway."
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
        shade_key=(kind,tuple(row["rgb"]),bool(row["colors"]))
        if shade_key not in kinds:
            mat=bpy.data.materials.new(f"Dune {kind} · native base")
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
            if row["colors"]:
                vertex=mat.node_tree.nodes.new("ShaderNodeVertexColor")
                vertex.layer_name="AtlasColor"
                mat.node_tree.links.new(vertex.outputs["Color"],shader.inputs["Base Color"])
            kinds[shade_key]=mat
        if row["colors"]:
            colors=tile.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
            rgb=row["colors"]
            for swatch,color in zip(colors.data,zip(rgb[::3],rgb[1::3],rgb[2::3])):
                swatch.color=(*color,1)
        tile.materials.append(kinds[shade_key])
        for i,values in enumerate(row["transforms"]):
            obj=bpy.data.objects.new(f"{row['key']} · {i+1}",tile)
            obj["runtime_pavement_key"],obj["runtime_pavement_index"],obj["runtime_kind"]=row["key"],i,kind
            scene.collection.objects.link(obj)
            obj["runtime_edge"],obj["runtime_from"],obj["runtime_to"]=row["edge"],row["partFrom"],row["partTo"]
            obj.matrix_world=model_transform(values)
    # Both runout rails are identical source boxes, so link their mesh too.
    rails=[o for o in scene.objects if o["runtime_kind"]=="road-runout-rail"]
    assert len(rails)==2
    unlinked=rails[1].data
    rails[1].data=rails[0].data
    bpy.data.meshes.remove(unlinked)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"dune-tempest-runtime-pavement.blend"),compress=True)
    print(len(scene.objects),"placements,",len(bpy.data.meshes),"editable meshes",{
        t:sum(o["runtime_kind"]==t for o in scene.objects) for t in sorted({k[0] for k in kinds})})


if __name__=="__main__":
    build()
