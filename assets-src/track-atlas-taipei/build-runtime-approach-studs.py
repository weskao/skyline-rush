"""Export linked Taipei edge studs from the runtime lane-mark plan."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
code = """
import {BoxGeometry, Matrix4, Object3D, Vector3, Color} from 'three';
import {appendTaipeiApproachStuds,TAIPEI_APPROACH_STUD_SLOTS} from './src/world-tour-details.js';
const cube=new BoxGeometry(1,1,1), holder={count:0}, matrices=[];
const m=new Object3D(), basis=new Matrix4(), v=parts=>new Vector3(...parts);
appendTaipeiApproachStuds(holder,(_mesh,index,id,station,lateral,y,scale,_origin,f)=>{
  basis.makeBasis(v(f.right),v(f.up),v(f.forward).negate());
  m.position.set(f.point.x,f.point.y,f.point.z)
    .addScaledVector(v(f.right),lateral).addScaledVector(v(f.up),y);
  m.quaternion.setFromRotationMatrix(basis);m.scale.set(...scale);m.updateMatrix();
  matrices.push({station,lateral,transform:m.matrix.toArray()});
},'taipei',0,1700,0,'high',false);
if(matrices.length!==TAIPEI_APPROACH_STUD_SLOTS)throw Error('Unstable native stud count');
console.log(JSON.stringify({positions:[...cube.attributes.position.array],indices:[...cube.index.array],
  tint:new Color('#d2cbb6').toArray(),matrices}));
cube.dispose();
"""
data = json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                      text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
positions, indices = data["positions"], data["indices"]
points = [(x,-z,y) for x,y,z in zip(positions[::3],positions[1::3],positions[2::3])]
mesh = bpy.data.meshes.new("Taipei approach stud · shared race box")
mesh.from_pydata(points,[],list(zip(indices[::3],indices[1::3],indices[2::3])))
assert not mesh.validate()
mesh.update()
material = bpy.data.materials.new("Taipei ivory road stud")
material.use_nodes = True
material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (*data["tint"], 1)
mesh.materials.append(material)
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse = basis.inverted()
collection = bpy.data.collections.new("Approach road studs · linked race placements")
scene.collection.children.link(collection)
for row in data["matrices"]:
    side = "left" if row["lateral"] < 0 else "right"
    obj = bpy.data.objects.new(f"Taipei approach stud · {row['station']:04d} m · {side}", mesh)
    collection.objects.link(obj)
    transform = row["transform"]
    matrix = Matrix(tuple(tuple(transform[j*4+i] for j in range(4)) for i in range(4)))
    obj.matrix_world = basis @ matrix @ inverse
    obj["race_station_m"] = row["station"]
    obj["lateral_m"] = row["lateral"]
assert len(collection.objects) == 162 and len(bpy.data.meshes) == 1
scene["runtime_source"] = "src/world-tour-details.js"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"taipei-runtime-approach-studs.blend"),compress=True)
print(len(collection.objects), "linked Taipei approach studs")
