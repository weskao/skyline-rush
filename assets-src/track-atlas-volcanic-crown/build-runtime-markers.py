"""Archive exact volcanic stone arch and the visible warning pylon batch."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
SOURCE="""
import {Matrix4,Scene} from 'three';
import {createVolcanicCrownRaceScene} from './src/volcanic-crown-race-scene.ts';
const world=new Scene(),race=createVolcanicCrownRaceScene(world), data=[];
const tmp=new Matrix4(), full=new Matrix4();
const add=(o,kind,key)=>{
 const m=o.material,g=o.geometry;
 const matrices=o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{
   o.getMatrixAt(i,tmp);return full.multiplyMatrices(o.matrixWorld,tmp).toArray();
 }):[o.matrixWorld.toArray()];
 const stations=g.attributes.volcanicPylonStation?.array;
 data.push({kind,key,points:[...g.attributes.position.array],indices:[...g.index.array],
   uv:g.attributes.uv?[...g.attributes.uv.array]:null,transforms:matrices,stations:stations?[...stations]:null,
   rgb:m.color.toArray(),roughness:m.roughness??.95,metal:m.metalness??0,alpha:m.opacity,emissive:m.emissive?.toArray(),glow:m.emissiveIntensity??0});
};
try{
 world.updateMatrixWorld(true);
 const arch=race.group.getObjectByName('basalt-arch');
 arch.children.forEach((o,i)=>add(o,i===0?'basalt-span':'basalt-foot','basalt-arch|'+i));
 add(race.group.getObjectByName('shortcut-pylons'),'visible-shortcut-pylons','shortcut-pylons');
}finally{race.dispose();}
console.log(JSON.stringify(data));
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
    scene["runtime_scope"]="Native rock arch and static warning-pylon sockets; live progress culling is runtime only."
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
        if kind not in kinds:
            mat=bpy.data.materials.new(f"Volcanic {kind} · native base")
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
            kinds[kind]=mat
        tile.materials.append(kinds[kind])
        for i,values in enumerate(row["transforms"]):
            obj=bpy.data.objects.new(f"{row['key']} · {i+1}",tile)
            obj["runtime_pavement_key"],obj["runtime_pavement_index"],obj["runtime_kind"]=row["key"],i,kind
            scene.collection.objects.link(obj)
            obj.matrix_world=model_transform(values)
            if row["stations"]:
                obj["runtime_warning_station_m"]=row["stations"][i]
    # Arch feet use the same source shape.
    rails=[o for o in scene.objects if o["runtime_kind"]=="basalt-foot"]
    assert len(rails)==2
    unlinked=rails[1].data
    rails[1].data=rails[0].data
    bpy.data.meshes.remove(unlinked)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"volcanic-crown-runtime-markers.blend"),compress=True)
    print(len(scene.objects),"placements,",len(bpy.data.meshes),"editable meshes",{
        t:sum(o["runtime_kind"]==t for o in scene.objects) for t in kinds})


if __name__=="__main__":
    build()
