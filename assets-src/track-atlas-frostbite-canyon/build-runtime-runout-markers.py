"""Export only the paired Frostbite finish markers, linked to one mesh."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
source = """
import {Matrix4,Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene());
const mesh=race.group.getObjectByName('edge-reflectors'), matrix=new Matrix4();
const poses=Array.from({length:18},(_,i)=>{
  mesh.getMatrixAt(mesh.count-18+i,matrix);
  return [...matrix.elements];
});
console.log(JSON.stringify({poses,xyz:[...mesh.geometry.attributes.position.array],
  faces:[...mesh.geometry.index.array], color:mesh.material.color.toArray(),
  emissive:mesh.material.emissive.toArray()}));
race.dispose();
"""
data = json.loads(run(["node", "--input-type=module", "-e", source], cwd=here.parent.parent,
                      text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
p, f = data["xyz"], data["faces"]
mesh = bpy.data.meshes.new("Cyan finish-buffer delineator")
mesh.from_pydata([(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])],
                 [], list(zip(f[::3], f[1::3], f[2::3])))
assert not mesh.validate() and len(mesh.polygons) == 12
mesh.update()
material = bpy.data.materials.new("Cyan reflector")
material.use_nodes = True
material.diffuse_color = (*data["color"], 1)
shader = material.node_tree.nodes.get("Principled BSDF")
shader.inputs["Base Color"].default_value = (*data["color"], 1)
shader.inputs["Emission Color"].default_value = (*data["emissive"], 1)
shader.inputs["Emission Strength"].default_value = 1.1
mesh.materials.append(material)
basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()
for i, transform in enumerate(data["poses"]):
    offset = (i // 2 + 1) * 24
    obj = bpy.data.objects.new(f"Finish +{offset:03d} m · {'right' if i%2 else 'left'}", mesh)
    obj.matrix_world = basis @ Matrix([transform[j::4] for j in range(4)]) @ inverse
    obj["runout_offset_m"] = offset
    scene.collection.objects.link(obj)
scene["runtime_source"] = "src/frostbite-race-scene.ts"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "frostbite-runtime-runout-markers.blend"), compress=True)
print("18 editable linked markers")
