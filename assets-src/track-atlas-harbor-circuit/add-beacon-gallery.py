"""Append only the editable maintenance gallery from the runtime verification export."""
import json
import sys
from pathlib import Path

import bpy

snapshot, output = sys.argv[sys.argv.index("--") + 1:]
name = "Lighthouse Maintenance Gallery"
assert name not in bpy.data.objects, "use the stock layout before adding the gallery"
data = json.loads(Path(snapshot).read_text())["parts"][name]
mesh = bpy.data.meshes.new(name)
mesh.from_pydata(data["positions"], [], data["triangles"])
mesh.update()
for poly in mesh.polygons:
    poly.use_smooth = True
mesh.normals_split_custom_set_from_vertices(data["normals"])
uvs = mesh.uv_layers.new(name="Three.js UV")
for loop in mesh.loops:
    uvs.data[loop.index].uv = data["uvs"][loop.vertex_index]
colors = mesh.color_attributes.new(name="Runtime Linear Color", type="FLOAT_COLOR", domain="POINT")
for cell, rgb in zip(colors.data, data["colors"], strict=True):
    cell.color = (*rgb, 1)
material = bpy.data.materials.new(name)
material.diffuse_color = (*data["material"]["linear"], 1)
material.use_nodes = True
nodes, links = material.node_tree.nodes, material.node_tree.links
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value = data["material"]["roughness"]
attr = nodes.new("ShaderNodeVertexColor")
attr.layer_name = colors.name
multiply = nodes.new("ShaderNodeMixRGB")
multiply.blend_type = "MULTIPLY"
multiply.inputs[0].default_value = 1
multiply.inputs[2].default_value = material.diffuse_color
links.new(attr.outputs["Color"], multiply.inputs[1])
links.new(multiply.outputs["Color"], bsdf.inputs["Base Color"])
mesh.materials.append(material)
obj = bpy.data.objects.new(name, mesh)
crown = bpy.data.objects["Lighthouse Lantern Crown"]
for collection in crown.users_collection:
    collection.objects.link(obj)
bpy.ops.wm.save_as_mainfile(filepath=str(Path(output).resolve()), compress=True)
