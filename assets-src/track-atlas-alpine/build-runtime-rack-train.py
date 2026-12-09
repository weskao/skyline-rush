"""Save the shared rack-car model and its exact three parked race poses."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
SOURCE = """
import { Group, Matrix4 } from 'three';
import { createAlpineRackTrain } from './src/alpine-rack-train.ts';
const train=createAlpineRackTrain(new Group());
train.update(3940,0,true);
const cars=train.root.children[0], mesh=cars.geometry, transform=new Matrix4();
const instances=Array.from({length:cars.count},(_,i)=>{
  cars.getMatrixAt(i,transform);
  return transform.toArray();
});
console.log(JSON.stringify({position:[...mesh.attributes.position.array],
  color:[...mesh.attributes.color.array], index:[...mesh.index.array], instances}));
train.dispose();
"""
data=json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
group=bpy.data.collections.new("Alpine rack train · three editable cars")
scene.collection.children.link(group)
position,color,index=(data[k] for k in ("position","color","index"))
g=bpy.data.meshes.new("Rack railway car · shared opaque runtime geometry")
g.from_pydata(list(zip(position[::3],[-z for z in position[2::3]],position[1::3])),[],
              list(zip(index[::3],index[1::3],index[2::3])))
assert not g.validate()
g.update()
layer=g.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
for vertex,rgb in zip(layer.data,zip(color[::3],color[1::3],color[2::3])):
    vertex.color=(*rgb,1)
material=bpy.data.materials.new("Rack carriage · warm red shell and coloured glass")
material.use_nodes=True
nodes,links=material.node_tree.nodes,material.node_tree.links
shader=nodes.get("Principled BSDF")
shader.inputs["Metallic"].default_value=.13
shader.inputs["Roughness"].default_value=.72
tint=nodes.new("ShaderNodeVertexColor")
tint.layer_name="AtlasColor"
links.new(tint.outputs["Color"],shader.inputs["Base Color"])
g.materials.append(material)
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
for i,values in enumerate(data["instances"]):
    car=bpy.data.objects.new(f"Rack car {i+1} · {3940-16*i} m",g)
    group.objects.link(car)
    matrix=Matrix(tuple(tuple(values[c*4+r] for c in range(4)) for r in range(4)))
    car.matrix_world=basis @ matrix @ inverse
    car["race_station_m"]=3940-16*i
assert len(group.objects)==3 and len(bpy.data.meshes)==1
scene.unit_settings.system="METRIC"
scene["runtime_source"]="src/alpine-rack-train.ts"
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"alpine-runtime-rack-train.blend"),compress=True)
print("Three rail-aligned rack cars sharing one edited mesh.")
