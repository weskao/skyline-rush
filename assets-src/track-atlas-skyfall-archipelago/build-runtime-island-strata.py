"""Export the exact shared Skyfall ridge and turf meshes with all high-tier placements."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
source = """
import {Matrix4,Scene} from 'three';
import {createSkyfallWorld} from './src/courses/skyfall-world.ts';
import {getSkyfallEdgeLength,SKYFALL_GROUND_PATH} from './src/courses/skyfall-archipelago.ts';
const world=createSkyfallWorld(new Scene(),'high'), transform=new Matrix4();
const names=new Map([['Skyfall playable hanging island meshes','Island strata'],
  ['Skyfall playable island terraces','Island turf']]);
const prototypes=new Map(), placements=new Map();
function capture(edgeId,localS) {
  world.setFocus([{edgeId,localS}]);
  for(const chunk of world.group.children)for(const mesh of chunk.children){
    const name=names.get(mesh.name);
    if(!name)continue;
    const g=mesh.geometry,colors=g.getAttribute('color');
    if(!prototypes.has(name)) prototypes.set(name, {
      position:[...g.getAttribute('position').array],index:[...g.index.array],
      colors:colors?[...colors.array]:null,tint:mesh.material.color.toArray(),
    });
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,transform);
      const isCrag=i>=(mesh.userData.baseIslandCount??mesh.count);
      placements.set(chunk.name+' / '+name+' / '+i,{name,isCrag,transform:transform.toArray()});
    }
  }
}
for(const edgeId of SKYFALL_GROUND_PATH){
  const length=getSkyfallEdgeLength(edgeId);
  for(let s=0;s<length;s+=150)capture(edgeId,s);
  capture(edgeId,length);
}
world.dispose();
console.log(JSON.stringify({ meshes:Object.fromEntries(prototypes),placements:[...placements] }));
"""
data = json.loads(run(["node","--input-type=module","-e",source],cwd=here.parent.parent,
                      text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
collection = bpy.data.collections.new("Skyfall hanging islands")
scene.collection.children.link(collection)
crags = bpy.data.collections.new("Approach crags (linked to island strata)")
collection.children.link(crags)
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse = basis.inverted()
assert set(data["meshes"]) == {"Island strata","Island turf"}
native = {}
for name, values in data["meshes"].items():
    positions, faces = values["position"], values["index"]
    geometry = bpy.data.meshes.new(name)
    geometry.from_pydata([(x,-z,y) for x,y,z in zip(positions[::3],positions[1::3],positions[2::3])],[],
                         list(zip(faces[::3],faces[1::3],faces[2::3])))
    assert not geometry.validate()
    geometry.update()
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .96 if name == "Island strata" else .98
    shader.inputs["Base Color"].default_value = (*values["tint"],1)
    if values["colors"]:
        colors = values["colors"]
        layer=geometry.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for point,rgb in zip(layer.data,zip(colors[::3],colors[1::3],colors[2::3])):
            point.color=(*rgb,1)
        vertex_colors=material.node_tree.nodes.new("ShaderNodeVertexColor")
        vertex_colors.layer_name="AtlasColor"
        material.node_tree.links.new(vertex_colors.outputs["Color"],shader.inputs["Base Color"])
    geometry.materials.append(material)
    native[name] = geometry

for name, item in data["placements"]:
    stage = name.replace("Skyfall streamed chunk ","")
    prefix = "Approach crag" if item["name"] == "Island strata" else "Approach turf cap"
    label = f"{prefix} · {stage}" if item["isCrag"] else stage
    obj = bpy.data.objects.new(label,native[item["name"]])
    (crags if item["isCrag"] else collection).objects.link(obj)
    values = item["transform"]
    matrix = Matrix(tuple(tuple(values[col*4+row] for col in range(4)) for row in range(4)))
    obj.matrix_world = basis @ matrix @ inverse
assert len(scene.objects)==84 and len(crags.objects)==16 and len(bpy.data.meshes)==2
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/skyfall-world.ts"
scene["runtime_instances"] = len(scene.objects)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"skyfall-runtime-island-strata.blend"),compress=True)
print(f"{len(scene.objects)} runtime island placements using {len(native)} shared meshes")
