"""Archive the faceted Alpine rocks replacing exposed uphill and descent huts or seated along the rail gallery."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
SOURCE = """
import {detailPlan} from './src/world-tour-scene.js';
import {solidParts} from './src/world-tour-solid-parts.js';
import {isAlpineSeatedRockFrontage} from './src/alpine-hillside-structures.ts';
import {createSceneryKit,terrainHeight} from './src/world-tour-scenery.js';
const id='alpine', kit=createSceneryKit(), parts={},rows=[];
try{
  for(let chunk=0;chunk<=85;chunk++){
    for(const item of detailPlan(id,chunk,'high',true,true)){
      if(item.kind!=='rock-cut'||solidParts(id,item).length||!isAlpineSeatedRockFrontage(item.distance,item.side))continue;
      const g=kit.build(id,item.kind,item.size,true);
      kit.place(g,id,item.distance,item.side*item.offset,terrainHeight(id,item.distance,item.side,item.offset),true);
      g.updateMatrixWorld(true);
      for(const [i,child] of g.children.entries()){
        const {geometry:geo}=child, {position}=geo.attributes;
        const role=i===3?'Granite ground footing':'Faceted granite';
        parts[role]??={p:[...position.array],color:child.material.color.toArray(),
          f:geo.index?[...geo.index.array]:Array.from({length:position.count},(_,j)=>j)};
        rows.push({station:item.distance,side:item.side,i,role,m:child.matrixWorld.toArray()});
      }
    }
  }
  console.log(JSON.stringify({parts,rows}));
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
    data = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/alpine-hillside-structures.ts + src/world-tour-scenery.js"
    meshes = {}
    for role, values in data["parts"].items():
        mesh = bpy.data.meshes.new(role)
        p,f = values["p"],values["f"]
        mesh.from_pydata([(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])],
                         [],list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate()
        mesh.update()
        material = bpy.data.materials.new(role)
        material.diffuse_color = (*values["color"],1)
        mesh.materials.append(material)
        meshes[role] = mesh
    for row in data["rows"]:
        station = row["station"]
        label = "Uphill rock" if station < 3000 else "Rail gallery rock" if station < 3900 else "Descent rock"
        obj = bpy.data.objects.new(f"{label} · {row['station']:.3f} m · part {row['i']}", meshes[row["role"]])
        obj["race_station_m"],obj["road_side"],obj["rock_part"]=row["station"],row["side"],row["i"]
        scene.collection.objects.link(obj)
        obj.matrix_world=matrix_for(row["m"])
    assert len(data["rows"]) == 120 and len(meshes) == 2
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"alpine-runtime-uphill-rocks.blend"),compress=True)


if __name__ == "__main__":
    build()
