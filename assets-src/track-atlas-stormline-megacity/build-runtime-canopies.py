"""Export the actual Stormline shelter box transforms and colour from the live shared draw."""
from pathlib import Path
from subprocess import run
import json
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Color,Matrix4,Scene} from 'three';
import {createStormlineRaceScene} from './src/stormline-megacity-race-scene.ts';
const scene=createStormlineRaceScene(new Scene()),poses=[],m=new Matrix4(),tint=new Color();
let prototype;
try{
  scene.group.traverse(o=>{
    if(o.userData.canopyFirstInstance===undefined)return;
    const g=o.geometry, first=o.userData.canopyFirstInstance, at=o.userData.canopyStations;
    prototype??={pos:[...g.attributes.position.array],index:[...g.index.array]};
    const subWidth=(o.count-first)/at.length;
    for(let i=first;i<o.count;i++){
      o.getMatrixAt(i,m);o.getColorAt(i,tint);
      poses.push({edge:o.name.slice('stormline:buildings:'.length),station:at[Math.floor((i-first)/subWidth)],
        part:(i-first)%subWidth,matrix:m.toArray(),rgb:tint.multiply(o.material.color).toArray()});
    }
  });
  console.log(JSON.stringify({prototype,poses}));
}finally{scene.dispose();}
"""
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE=BASIS.inverted()


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                        text=True,capture_output=True,check=True).stdout)


def matrix_for(a):
    return BASIS@Matrix([a[i::4] for i in range(4)])@INVERSE


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/courses/stormline-canopies.ts"
    p,f=(data["prototype"][k] for k in ("pos","index"))
    mesh=bpy.data.meshes.new("Stormline canopy frame · shared original box")
    mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(f[::3],f[1::3],f[2::3])))
    assert not mesh.validate()
    mesh.update()
    mat=bpy.data.materials.new("Canopy painted steel")
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    bsdf=nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value=.28
    bsdf.inputs["Metallic"].default_value=.58
    mat.node_tree.links.new(nodes.new("ShaderNodeObjectInfo").outputs["Color"],bsdf.inputs["Base Color"])
    mesh.materials.append(mat)
    collections={}
    for row in data["poses"]:
        station=row["edge"],row["station"]
        if station not in collections:
            group=bpy.data.collections.new(f"{station[0]} · {station[1]:04d} m")
            scene.collection.children.link(group)
            collections[station]=group
        obj=bpy.data.objects.new(f"Shelter · {station[0]} · {station[1]:04d} m · {row['part']:02d}",mesh)
        obj["race_edge_id"],obj["edge_station_m"],obj["shelter_part"]=(*station,row["part"])
        collections[station].objects.link(obj)
        obj.matrix_world=matrix_for(row["matrix"])
        obj.color=(*row["rgb"],1)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"stormline-runtime-canopies.blend"),compress=True)
    print(f"Exported {len(data['poses'])} exact linked pieces in {len(collections)} shelters.")


if __name__=="__main__":
    build()
