"""Export only the optional native Mid/High snow-rock collar for the Aurora gallery."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
ARCHIVE = "aurora-runtime-gallery-ridge.blend"
LABEL = "Outer gallery snow-rock collar"
EXTRACT = """
import assert from 'node:assert/strict';
import { classicRoadRoute } from './src/classic-road-routes.ts';
import { createAuroraGalleryGeometry } from './src/aurora-gallery.ts';
const route=classicRoadRoute('aurora'), base=createAuroraGalleryGeometry(route), roof=createAuroraGalleryGeometry(route,true);
const first=base.attributes.position.count, start=roof.userData.outerRidgeIndexStart;
assert.equal(start,base.index.count);
for(const key of ['position','color','normal','galleryConcrete']){
  const values=base.attributes[key].array;
  assert.deepEqual(roof.attributes[key].array.slice(0,values.length),values);
}
assert.deepEqual(roof.index.array.slice(0,start),base.index.array);
const indices=Array.from(roof.index.array.slice(start),i=>i-first);
assert.ok(indices.length && indices.every(i=>i>=0 && i<roof.attributes.position.count-first));
const suffix=key=>Array.from(roof.attributes[key].array.slice(3*first));
console.log(JSON.stringify({p:suffix('position'),c:suffix('color'),n:suffix('normal'),f:indices}));
"""


def extract():
    return json.loads(run(
        ["node", "--input-type=module", "-e", EXTRACT], cwd=HERE.parent.parent,
        text=True, capture_output=True, check=True
    ).stdout)


def triplets(values):
    return list(zip(values[::3], values[1::3], values[2::3]))


def build():
    row = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/aurora-gallery-outer-ridge.ts"
    vertices = [(x, -z, y) for x, y, z in triplets(row["p"])]
    anchor = vertices[0]
    mesh = bpy.data.meshes.new(LABEL)
    mesh.from_pydata([tuple(a-b for a, b in zip(v, anchor)) for v in vertices], [], triplets(row["f"]))
    assert not mesh.validate(), LABEL
    mesh.update()
    for face in mesh.polygons:
        face.use_smooth = True
    mesh.normals_split_custom_set_from_vertices([(x, -z, y) for x, y, z in triplets(row["n"])])
    ink = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for color, rgb in zip(ink.data, triplets(row["c"]), strict=True):
        color.color = (*rgb, 1)
    material = bpy.data.materials.new("Aurora snow-rock collar · native vertex color")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .88
    palette = nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(material)
    obj = bpy.data.objects.new(LABEL, mesh)
    obj.location = anchor
    obj["runtime_quality"] = "Finite Medium/High"
    scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / ARCHIVE), compress=True)
    print(f"Exported the outer collar: {len(mesh.vertices)} vertices, {len(mesh.polygons)} faces.")


if __name__ == "__main__":
    build()
