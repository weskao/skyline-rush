"""Export the three linked Aurora fir layers and their fixed world transforms."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
source = """
import {Matrix4,Scene} from 'three';
import {createClassicTrackScenery} from './src/classic-track-scenery.ts';
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {auroraFirCompanions,AURORA_FIR_COMPANIONS} from './src/aurora-forest-bands.ts';
const kit=createClassicTrackScenery(new Scene()), route=classicRoadRoute('aurora');
kit.update('aurora',route,121,'high',true);
const batches=kit.groups.aurora.children.slice(0,3), matrix=new Matrix4();
const parts=batches.map((m,i)=>{
  const {position}=m.geometry.attributes;
  return {name:['Fir needles','Fir trunks','Fir snow crowns'][i], positions:[...position.array],
    indices:m.geometry.index?[...m.geometry.index.array]:Array.from({length:position.count},(_,i)=>i),
    color:m.material.color.toArray(), poses:[]};
});
for(let from=0;from<4000;from+=24*60){
  kit.update('aurora',route,from+121,'high');
  for(let i=0;i<24&&from+i*60<4000;i++){
    for(const [layer,mesh] of batches.entries()){
      mesh.getMatrixAt(i,matrix);
      parts[layer].poses.push({station:from+i*60,transform:[...matrix.elements]});
    }
  }
}
// Use real nearby High windows; archive each authored stem only once.
const savedStems=new Set();
for(const first of [0,1980,2880,7260,8640]){
  kit.update('aurora',route,first+120,'high',true);
  for(const [i,{station}] of auroraFirCompanions(first,first+23*60,'high').entries()){
    if(savedStems.has(station))continue;
    savedStems.add(station);
    for(const [layer,mesh] of batches.entries()){
      mesh.getMatrixAt(24+i,matrix);
      parts[layer].poses.push({station,transform:[...matrix.elements]});
    }
  }
}
if(savedStems.size!==AURORA_FIR_COMPANIONS.length)throw Error('Fir archive misses authored stems');
kit.dispose();
console.log(JSON.stringify(parts));
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", source], cwd=here.parent.parent,
                           text=True, capture_output=True, check=True).stdout)


def main():
    parts = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    inverse = basis.inverted()
    for part in parts:
        name = part["name"]
        p, f, color = (part[key] for key in ("positions", "indices", "color"))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])],
                         [], list(zip(f[::3], f[1::3], f[2::3])))
        assert not mesh.validate()
        mesh.update()
        material = bpy.data.materials.new(name)
        material.diffuse_color = (*color, 1)
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*color, 1)
        shader.inputs["Roughness"].default_value = .94
        mesh.materials.append(material)
        collection = bpy.data.collections.new(name)
        scene.collection.children.link(collection)
        for pose in part["poses"]:
            metre, transform = pose["station"], pose["transform"]
            obj = bpy.data.objects.new(f"{name} · {metre:04d} m", mesh)
            obj.matrix_world = basis @ Matrix([transform[i::4] for i in range(4)]) @ inverse
            obj["forest_station_m"] = metre
            collection.objects.link(obj)
    scene["runtime_source"] = "src/aurora-forest-bands.ts + src/aurora-fir-profile.ts"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "aurora-runtime-fir-bands.blend"), compress=True)
    print(f"{sum(len(layer['poses']) for layer in parts)} linked fir parts; {len(parts[0]['poses'])} fixed stations and three editable meshes")


if __name__ == "__main__":
    main()
