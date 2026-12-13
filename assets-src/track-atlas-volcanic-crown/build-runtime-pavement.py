"""Archive exact road, foundation, flyover slab and extending finish runway."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
SOURCE="""
import {Matrix4, Scene} from 'three';
import {createVolcanicCrownRaceScene} from './src/volcanic-crown-race-scene.ts';
const scene=new Scene(), race=createVolcanicCrownRaceScene(scene), rows=[];
const valid=new Set(['physical-road','basalt-road-foundation','shortcut-deck','road-runout-deck','road-runout-bed','road-runout-rail','road-runout-marks']);
const tmp=new Matrix4(), world=new Matrix4(), duplicate=new Map();
try{
  scene.updateMatrixWorld(true);
  race.group.traverse(o=>{
    if(!valid.has(o.name))return;
    const m=o.material,g=o.geometry;
    const k=o.parent.name+'|'+o.name, index=duplicate.get(k)??0;
    duplicate.set(k,index+1);
    const transforms=o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{
      o.getMatrixAt(i,tmp);return world.multiplyMatrices(o.matrixWorld,tmp).toArray();
    }):[o.matrixWorld.toArray()];
    rows.push({key:k+'|'+index,kind:o.name,points:[...g.attributes.position.array],indices:[...g.index.array],
      uv:g.attributes.uv?[...g.attributes.uv.array]:null,
      colors:m.vertexColors&&g.attributes.color?[...g.attributes.color.array]:null,transforms,
      rgb:m.color.toArray(),roughness:m.roughness??.95,metal:m.metalness??0,alpha:m.opacity,emissive:m.emissive?.toArray(),glow:m.emissiveIntensity??0});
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
    scene["runtime_source"]="src/volcanic-crown-race-scene.ts"
    scene["runtime_scope"]="Mainline, foundation, semi-transparent first-visible span and 1,500 m physical-looking runout; runtime shaders separate."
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
        if row["colors"]:
            colors=tile.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
            for i,d in enumerate(colors.data):
                d.color=(*row["colors"][i*3:i*3+3],1)
        kind=row["kind"]
        if kind not in kinds:
            mat=bpy.data.materials.new(f"Volcanic {kind} · native base")
            mat.diffuse_color=(*row["rgb"],row["alpha"])
            mat.use_nodes=True
            shader=mat.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value=(*row["rgb"],1)
            if row["colors"]:
                layer=mat.node_tree.nodes.new("ShaderNodeVertexColor")
                layer.layer_name="AtlasColor"
                mat.node_tree.links.new(layer.outputs["Color"],shader.inputs["Base Color"])
            shader.inputs["Alpha"].default_value=row["alpha"]
            shader.inputs["Roughness"].default_value=row["roughness"]
            shader.inputs["Metallic"].default_value=row["metal"]
            if row.get("emissive"):
                shader.inputs["Emission Color"].default_value=(*row["emissive"],1)
                shader.inputs["Emission Strength"].default_value=row["glow"]
            kinds[kind]=mat
        tile.materials.append(kinds[kind])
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
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"volcanic-crown-runtime-pavement.blend"),compress=True)
    print(len(scene.objects),"placements,",len(bpy.data.meshes),"editable meshes",{
        t:sum(o["runtime_kind"]==t for o in scene.objects) for t in kinds})


if __name__=="__main__":
    build()
