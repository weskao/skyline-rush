"""Export the exact opaque glacier horizon tail from the existing runtime tiles."""
import json
from pathlib import Path
from subprocess import run

import bpy

ROOT=Path(__file__).resolve().parent
SOURCE="""
import {Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const world=createFrostbiteRaceScene(new Scene()), tiles=[];
try{
  world.group.traverse(mesh=>{
    const g=mesh.geometry, n=g?.userData.basinHorizonVertex;
    if(n===undefined)return;
    const {basinHorizonIndex:i}=g.userData;
    const p=[...g.attributes.position.array.slice(n*3)], c=[...g.attributes.color.array.slice(n*3)];
    const f=[...g.index.array.slice(i)].map(v=>v-n);
    if(f.some(v=>v<0||v>=p.length/3))throw Error('Horizon triangles reference other layers');
    tiles.push({tile:mesh.parent.name,p,c,f});
  });
}finally{world.dispose();}
console.log(JSON.stringify(tiles));
"""

def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=ROOT.parent.parent,check=True,capture_output=True,text=True).stdout)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/courses/frostbite-basin-horizon.ts"
    snow=bpy.data.materials.new("Basin horizon · opaque glacier strata")
    snow.use_nodes=True
    graph=snow.node_tree
    graph.nodes.get("Principled BSDF").inputs["Roughness"].default_value=.67
    node=graph.nodes.new("ShaderNodeVertexColor");node.layer_name="AtlasColor"
    graph.links.new(node.outputs["Color"],graph.nodes.get("Principled BSDF").inputs["Base Color"])
    for row in extract():
        p,c,f=(row[k] for k in ("p","c","f"))
        world=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3],strict=True)]
        origin=world[0];name="Terminal glacier horizon · "+row["tile"]
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(a-b for a,b in zip(v,origin,strict=True)) for v in world],[],
                         list(zip(f[::3],f[1::3],f[2::3],strict=True)))
        assert not mesh.validate(),name
        mesh.update()
        color=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for entry,rgb in zip(color.data,zip(c[::3],c[1::3],c[2::3],strict=True),strict=True):
            entry.color=(*rgb,1)
        obj=bpy.data.objects.new(name,mesh);obj.location=origin
        obj["runtime_horizon_tile"]=row["tile"]
        obj.data.materials.append(snow)
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"frostbite-runtime-basin-horizon.blend"),compress=True)

if __name__=="__main__":
    build()
