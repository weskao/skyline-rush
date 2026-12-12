"""Export the actual finite High Alpine maintenance-roof instances."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
SOURCE = """
import { RACE_TRACKS } from './src/game.js';
import { detailPlan, WORLD_THEMES } from './src/world-tour-scene.js';
import { blocksLandmark } from './src/world-tour-landmark-frontage.js';
import { createSceneryKit, detailSetPlan, SCENERY_CHUNK_METRES, terrainHeight } from './src/world-tour-scenery.js';
import { solidParts } from './src/world-tour-solid-parts.js';
const id='alpine', kit=createSceneryKit(), length=RACE_TRACKS[id].length;
const block=item=>WORLD_THEMES[id].landmarks.some(landmark=>blocksLandmark(id,landmark,item));
const rows=[];
try {
  const demo=kit.build(id,'maintenance-hut',1,true).getObjectByName('Alpine maintenance gable');
  for(let chunk=0;chunk*SCENERY_CHUNK_METRES<=length;chunk++){
    const stream=[...detailPlan(id,chunk,'high',true,true),...detailSetPlan(id,chunk,'high',block,true,true)];
    for(const item of stream){
      if(item.kind!=='maintenance-hut'||item.distance>length||solidParts(id,item).length)continue;
      const g=kit.build(id,item.kind,item.size,true);
      kit.place(g,id,item.distance,item.offset*item.side,terrainHeight(id,item.distance,item.side,item.offset,false),true);
      g.updateMatrixWorld(true);
      const roof=g.getObjectByName('Alpine maintenance gable');
      rows.push({s:item.distance,side:item.side,m:roof.matrixWorld.toArray()});
    }
  }
  console.log(JSON.stringify({p:Array.from(demo.geometry.attributes.position.array),
    color:demo.material.color.toArray(),rows}));
}finally{kit.dispose();}
"""
BASIS = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE = BASIS.inverted()


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def matrix_for(flat):
    return BASIS @ Matrix([flat[i::4] for i in range(4)]) @ INVERSE


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/alpine-hut-roof.ts"
    mesh=bpy.data.meshes.new("Alpine slate gable · shared")
    p=data["p"]
    points=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    mesh.from_pydata(points,[],[(i,i+1,i+2) for i in range(0,len(points),3)])
    assert not mesh.validate() and len(mesh.polygons)==8
    mesh.update()
    coat=bpy.data.materials.new("Alpine slate green")
    coat.use_nodes=True
    shader=coat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=(*data["color"],1)
    mesh.materials.append(coat)
    for row in data["rows"]:
        name=f"Slate gable · {row['s']:.3f} m / {row['side']:+d}"
        o=bpy.data.objects.new(name,mesh)
        o["race_station_m"]=row["s"]
        o["road_side"]=row["side"]
        scene.collection.objects.link(o)
        o.matrix_world=matrix_for(row["m"])
    assert data["rows"]
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"alpine-runtime-hut-roofs.blend"),compress=True)
    print(f"{len(data['rows'])} editable roof placements share one 8-face mesh.")


if __name__=="__main__":
    build()
