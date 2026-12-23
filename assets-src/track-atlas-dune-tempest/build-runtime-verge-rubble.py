"""Generate the editable broken sandstone and roadside stacks on the Dune sand verge from the game source."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
BLEND = "dune-tempest-runtime-verge-rubble.blend"


def extract():
    return json.loads(run(["node", str(HERE / "export-runtime-verge-rubble.mjs")],
                          cwd=HERE.parent.parent, text=True, capture_output=True, check=True).stdout)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/courses/dune-verge-rubble.ts, src/courses/dune-roadside-stacks.ts"
    material = bpy.data.materials.new("Verge rubble · Race palette")
    material.use_nodes = True
    shader = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 1
    palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
    group = bpy.data.collections.new("Dune verge · Broken sandstone")
    scene.collection.children.link(group)
    for row in extract():
        p, i, c = (row[key] for key in ("points", "indices", "colors"))
        mesh = bpy.data.meshes.new(f"{row['id']} · {row['part']}")
        mesh.from_pydata([(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])],
                         [], list(zip(i[::3], i[1::3], i[2::3])))
        assert not mesh.validate(verbose=True)
        mesh.update()
        for k, color in enumerate(mesh.color_attributes.new(
                name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data):
            color.color = (*c[k*3:k*3+3], 1)
        obj = bpy.data.objects.new(mesh.name, mesh)
        obj.data.materials.append(material)
        group.objects.link(obj)
        print(f"{mesh.name}: {len(mesh.vertices)} vertices and {len(mesh.polygons)} triangles")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / BLEND), compress=True)


if __name__ == "__main__":
    build()
