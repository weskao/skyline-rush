"""Export the game's grounded Monsoon verge fern poses as linked Blender meshes."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
code = """
import {Matrix4} from 'three';
import {makeMonsoonRidgeFern} from './src/courses/monsoon-ridge-fern.ts';
import {createMonsoonRuinsChunk} from './src/courses/monsoon-ruins-scene.ts';
import {MONSOON_RUINS_COURSE,MONSOON_RUNOUT} from './src/courses/monsoon-ruins.ts';
const geometry=makeMonsoonRidgeFern(), matrix=new Matrix4(), tiles=[];
const sceneryEnd=MONSOON_RUINS_COURSE.length+MONSOON_RUNOUT;
for(let from=0;from<sceneryEnd;from+=240){
  const to=Math.min(from+240,sceneryEnd);
  const holder=createMonsoonRuinsChunk({from,to,quality:'high'});
  try{
    holder.update(0,true);
    const batch=holder.group.getObjectByName('monsoon-wind-swaying-fern');
    if(!batch?.instanceColor || batch.geometry.index?.count!==30) throw Error('Wrong fern geometry');
    const tint=batch.material.color.toArray();
    const items=Array.from({length:batch.count},(_,i)=>{
      batch.getMatrixAt(i,matrix);
      const color=[0,1,2].map(j=>tint[j]*batch.instanceColor.array[i*3+j]);
      return {transform:[...matrix.elements],color};
    });
    tiles.push({from,items});
  }finally{holder.dispose();}
}
console.log(JSON.stringify({p:[...geometry.attributes.position.array],f:[...geometry.index.array],tiles}));
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                          text=True, capture_output=True, check=True).stdout)


def build():
    data = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mesh = bpy.data.meshes.new("Grounded wet broadleaf · shared template")
    p, f = (data[key] for key in ("p", "f"))
    mesh.from_pydata([(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])],
                     [], list(zip(f[::3], f[1::3], f[2::3])))
    assert len(mesh.polygons) == 10 and not mesh.validate()
    mesh.update()
    mat = bpy.data.materials.new("Wet broadleaf · per-instance tint")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .94
    obj_info = nodes.new("ShaderNodeObjectInfo")
    mat.node_tree.links.new(obj_info.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(mat)
    basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    inverse = basis.inverted()
    for tile in data["tiles"]:
        station = tile["from"]
        cell = bpy.data.collections.new(f"Verge · {station:05d} m")
        scene.collection.children.link(cell)
        for i, item in enumerate(tile["items"], start=1):
            obj = bpy.data.objects.new(f"Fern {station:05d} · {i:02d}", mesh)
            values = item["transform"]
            obj.matrix_world = basis @ Matrix([values[axis::4] for axis in range(4)]) @ inverse
            obj.color = (*[min(value, 1) for value in item["color"]], 1)
            obj["chunk_start_m"] = station
            cell.objects.link(obj)
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/courses/monsoon-ridge-fern.ts"
    scene["note"] = "Reduced-motion rest pose; game animates the same linked silhouette."
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "monsoon-runtime-ridge-ferns.blend"), compress=True)
    print(len(scene.objects), "linked ground-verge plants;", len(mesh.polygons), "triangles per plant")


if __name__ == "__main__":
    build()
