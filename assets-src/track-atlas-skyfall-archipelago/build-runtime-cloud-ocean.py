"""Bake the game cloud ocean's exact mesh, tint, and high-tier instance transforms."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
SOURCE = """
import { Matrix4, Scene } from 'three';
import { createSkyfallWorld } from './src/courses/skyfall-world.ts';
const world = createSkyfallWorld(new Scene(), 'high');
const cloud = world.group.getObjectByName('Skyfall playable cloud ocean');
const { position, color } = cloud.geometry.attributes;
const matrix = new Matrix4();
const transforms = Array.from({ length: cloud.count }, (_, i) => {
  cloud.getMatrixAt(i, matrix);
  return matrix.toArray();
});
console.log(JSON.stringify({positions: [...position.array], colors: [...color.array],
  faces: [...cloud.geometry.index.array], tint: cloud.material.color.toArray(),
  opacity: cloud.material.opacity, transforms}));
world.dispose();
"""
data = json.loads(run(["node", "--input-type=module", "-e", SOURCE], cwd=HERE.parent.parent,
                      text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
collection = bpy.data.collections.new("Skyfall · layered cloud ocean")
scene.collection.children.link(collection)
positions, faces, colors = data["positions"], data["faces"], data["colors"]
geometry = bpy.data.meshes.new("Cloud puff · shared crown and underside")
geometry.from_pydata(list(zip(positions[::3], [-v for v in positions[2::3]], positions[1::3])), [],
                    list(zip(faces[::3], faces[1::3], faces[2::3])))
assert not geometry.validate()
geometry.update()
assert len(geometry.vertices) * 4 == len(colors)
alpha = data["opacity"]
tint = data["tint"]
attributes = geometry.color_attributes.new(name="AtlasCloudRGBA", type="FLOAT_COLOR", domain="POINT")
for index, point in enumerate(attributes.data):
    start = 4 * index
    point.color = tuple(colors[start + i] * tint[i] for i in range(3)) + (alpha * colors[start + 3],)
material = bpy.data.materials.new("Cloud ocean · baked vertex opacity")
material.use_nodes = True
material.surface_render_method = "DITHERED"
nodes, links = material.node_tree.nodes, material.node_tree.links
nodes.clear()
colors_node = nodes.new("ShaderNodeVertexColor")
colors_node.layer_name = "AtlasCloudRGBA"
emission = nodes.new("ShaderNodeEmission")
transparent = nodes.new("ShaderNodeBsdfTransparent")
mix = nodes.new("ShaderNodeMixShader")
out = nodes.new("ShaderNodeOutputMaterial")
links.new(colors_node.outputs["Color"], emission.inputs["Color"])
links.new(colors_node.outputs["Alpha"], mix.inputs[0])
links.new(transparent.outputs[0], mix.inputs[1])
links.new(emission.outputs[0], mix.inputs[2])
links.new(mix.outputs[0], out.inputs["Surface"])
geometry.materials.append(material)
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse = basis.inverted()
for index, values in enumerate(data["transforms"], 1):
    obj = bpy.data.objects.new(f"Cloud puff {index:02d}", geometry)
    collection.objects.link(obj)
    matrix = Matrix(tuple(tuple(values[col * 4 + row] for col in range(4)) for row in range(4)))
    obj.matrix_world = basis @ matrix @ inverse
assert len(collection.objects) == 96 and len(bpy.data.meshes) == 1
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/skyfall-world.ts"
scene["runtime_instances"] = len(collection.objects)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "skyfall-runtime-cloud-ocean.blend"), compress=True)
print(f"{len(collection.objects)} editable puffs share one source mesh and one opacity material")
