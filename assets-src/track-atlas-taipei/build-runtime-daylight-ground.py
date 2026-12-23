"""Mirror Taipei daylight, gate, market or between-block paving geometry without adding a collider."""
from pathlib import Path
from subprocess import run
import json
import sys
import bpy

HERE = Path(__file__).resolve().parent
SOURCE = """
import { createTaipeiDaylightGeometry } from './src/taipei-daylight-ground.ts';
const g=createTaipeiDaylightGeometry();
console.log(JSON.stringify({position:Array.from(g.attributes.position.array),
  color:Array.from(g.attributes.color.array),index:Array.from(g.index.array)}));
g.dispose();
"""


def extract(market=False, *, gate=False, return_land=False, gap=False):
    kind = "Gap" if gap else "ReturnLand" if return_land else "Gate" if gate else "Market" if market else "Daylight"
    source = SOURCE.replace("createTaipeiDaylightGeometry", f"createTaipei{kind}Geometry")
    return json.loads(run(["node", "--input-type=module", "-e", source], cwd=HERE.parent.parent,
                          check=True, capture_output=True, text=True).stdout)


def build(market=False, *, gate=False, return_land=False, gap=False):
    model = extract(market, gate=gate, return_land=return_land, gap=gap)
    area = "Gap" if gap else "Return" if return_land else "Gate" if gate else "Market" if market else "Daylight"
    xyz, rgb, index = (model[key] for key in ("position", "color", "index"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    label = {"Gap": "Taipei land between blocks", "Return": "Taipei riverside land frontage", "Gate": "Taipei gate plaza ground",
             "Market": "Taipei temple market ground", "Daylight": "Taipei daylight block ground"}[area]
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(list(zip(xyz[::3],[-z for z in xyz[2::3]],xyz[1::3])),[],
                    list(zip(index[::3],index[1::3],index[2::3])))
    assert not mesh.validate()
    mesh.update()
    ink = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for vertex, color in zip(ink.data, zip(rgb[::3],rgb[1::3],rgb[2::3]), strict=True):
        vertex.color=(*color,1)
    material = bpy.data.materials.new(f"{area} municipal paving")
    material.use_nodes = True
    target = material.node_tree.nodes.get("Principled BSDF")
    target.inputs["Roughness"].default_value=.95
    vertex_color=material.node_tree.nodes.new("ShaderNodeVertexColor")
    vertex_color.layer_name="AtlasColor"
    material.node_tree.links.new(vertex_color.outputs["Color"],target.inputs["Base Color"])
    mesh.materials.append(material)
    obj = bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.unit_settings.system="METRIC"
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/f"taipei-runtime-{area.lower()}-ground.blend"),compress=True)
    print(f"{len(mesh.vertices)} runtime vertices, {len(mesh.polygons)} {area.lower()} paving faces.")


if __name__ == "__main__":
    build("--market" in sys.argv, gate="--gate" in sys.argv, return_land="--return-land" in sys.argv,
          gap="--gap" in sys.argv)
