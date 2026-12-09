"""Make an editable Aurora lake authoring kit from the runtime shoreline."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
root = here.parent.parent
source = """
import {createAuroraLakeReview} from './assets-src/track-atlas-aurora/lake-review-mesh.mjs';
console.log(JSON.stringify(createAuroraLakeReview()));
"""
parts = json.loads(run(["node", "--input-type=module", "-e", source], cwd=root,
                       text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
collection = bpy.data.collections.new("Editable Aurora lake material preview")
scene.collection.children.link(collection)
for data, roughness in zip(parts, (.24, .76, .56)):
    coords, rgb, ids = (data[k] for k in ("xyz", "color", "faces"))
    points = [(x, -z, y) for x, y, z in zip(coords[::3], coords[1::3], coords[2::3])]
    origin = points[0]
    faces = list(zip(ids[::3], ids[1::3], ids[2::3]))
    mesh = bpy.data.meshes.new(data["name"])
    mesh.from_pydata([tuple(x-o for x,o in zip(p,origin)) for p in points], [], faces)
    assert not mesh.validate() and len(mesh.polygons) == len(faces)
    mesh.update()
    colors = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for vertex, color in zip(colors.data, zip(rgb[::3], rgb[1::3], rgb[2::3])):
        vertex.color = (*color, 1)
    material = bpy.data.materials.new(data["name"])
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = roughness
    palette = nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(material)
    obj = bpy.data.objects.new(data["name"], mesh)
    collection.objects.link(obj)
    obj.location = origin
scene["note"] = "Native static authoring preview using the live shore outline, not a game asset."
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "aurora-lake-review.blend"), compress=True)
print([len(o.data.polygons) for o in collection.objects], "editable faces in three layers")
