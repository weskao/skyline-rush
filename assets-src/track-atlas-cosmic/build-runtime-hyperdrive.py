"""Export the exact curved Cosmic hyperdrive shells used by runtime chunks."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {createCosmicHyperdriveMaterial,createCosmicHyperdriveShell} from './src/cosmic-hyperdrive-shell.ts';
import {SCENERY_CHUNK_METRES as n} from './src/world-tour-scenery.js';
import {RACE_TRACKS} from './src/game.js';
const section=RACE_TRACKS.cosmic.sections.find(s=>s.type==='boost-tunnel');
const material=createCosmicHyperdriveMaterial(), sections=[];
for(let s=Math.floor(section.from/n)*n;s<section.to;s+=n){
  const from=Math.max(s,section.from), to=Math.min(s+n,section.to);
  const {geometry:g}=createCosmicHyperdriveShell(from,to,section.from,section.to,material,true,true);
  sections.push({from,to,positions:Array.from(g.attributes.position.array),
    colors:Array.from(g.attributes.color.array),panelUv:Array.from(g.attributes.uv.array),indices:Array.from(g.index.array)});
  g.dispose();
}
material.dispose(); console.log(JSON.stringify(sections));
"""


def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                          text=True, capture_output=True, check=True).stdout)


def add_lower_bay(material):
    """Extend the existing static vertex-color preview without changing roof grading."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    uv_node, = (n for n in nodes if n.type == "UVMAP" and n.uv_map == "AtlasPanelUV")
    coords = uv_node.outputs["UV"].links[0].to_node
    u, v = coords.outputs["X"], coords.outputs["Y"]
    mix = nodes.get("Principled BSDF").inputs["Base Color"].links[0].from_node
    assert mix.type == "MIX_RGB" and mix.blend_type == "MULTIPLY"
    old_link, = mix.inputs[2].links
    grade = old_link.from_socket

    def math(op, a, b=0):
        node = nodes.new("ShaderNodeMath")
        node.operation = op
        for i, value in enumerate((a, b)):
            if isinstance(value, (float, int)):
                node.inputs[i].default_value = value
            else:
                links.new(value, node.inputs[i])
        return node.outputs[0]

    height = math("MINIMUM", math("MAXIMUM", math("DIVIDE", math("SUBTRACT", v, 1.12), 3.18), 0), 1)
    field = math("DIVIDE", math("ADD", math("SUBTRACT", math("MULTIPLY", u, -1), 1),
                              math("MULTIPLY", height, .82)), 6)
    joint = math("ABSOLUTE", math("SUBTRACT", math("FRACT", math("ADD", field, .5)), .5))
    gate = math("LESS_THAN", u, -.5)
    lower = math("SUBTRACT", 1, math("MULTIPLY", .66, math("MULTIPLY", gate, math("LESS_THAN", joint, .032))))
    result = math("MULTIPLY", grade, lower)
    result.node.label = "Hyperdrive lower bay · static joints"
    links.remove(old_link)
    links.new(result, mix.inputs[2])


def build():
    sections = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    material = bpy.data.materials.new("Hyperdrive panels · static vertex color")
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .64
    shader.inputs["Metallic"].default_value = .17
    palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    nodes, links = material.node_tree.nodes, material.node_tree.links
    uv_node = nodes.new("ShaderNodeUVMap")
    uv_node.uv_map = "AtlasPanelUV"
    coords = nodes.new("ShaderNodeSeparateXYZ")
    links.new(uv_node.outputs["UV"], coords.inputs[0])

    def math(op, a, b=0):
        node = nodes.new("ShaderNodeMath")
        node.operation = op
        for i, value in enumerate((a, b)):
            if isinstance(value, (float, int)):
                node.inputs[i].default_value = value
            else:
                links.new(value, node.inputs[i])
        return node.outputs[0]

    u, v = coords.outputs["X"], coords.outputs["Y"]
    h = math("DIVIDE", v, 3.1)
    stagger = math("MULTIPLY", math("MODULO", math("FLOOR", h), 2), .5)
    w = math("ADD", math("DIVIDE", u, 7.5), stagger)

    def seam(axis, width):
        edge = math("ABSOLUTE", math("SUBTRACT", math("FRACT", math("ADD", axis, .5)), .5))
        return math("LESS_THAN", edge, width)

    joint = math("MAXIMUM", seam(w,.022), seam(h,.027))
    enabled = math("GREATER_THAN", u,.5)
    grade = math("SUBTRACT", 1, math("MULTIPLY", .58, math("MULTIPLY", joint, enabled)))
    mix = nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    links.new(palette.outputs["Color"], mix.inputs[1])
    links.new(grade, mix.inputs[2])
    links.new(mix.outputs[0], shader.inputs["Base Color"])
    add_lower_bay(material)

    for section in sections:
        start, stop, p, indices, colors, panel_uv = (
            section[k] for k in ("from", "to", "positions", "indices", "colors", "panelUv"))
        coords = [(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])]
        origin = coords[0]
        name = f"Hyperdrive · {start}–{stop} m"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v[j]-origin[j] for j in range(3)) for v in coords], [],
                         list(zip(indices[::3], indices[1::3], indices[2::3])))
        assert not mesh.validate()
        mesh.update()
        uv_layer = mesh.uv_layers.new(name="AtlasPanelUV")
        assert len(panel_uv) == len(mesh.vertices)*2
        for loop in mesh.loops:
            pair = loop.vertex_index*2
            uv_layer.data[loop.index].uv = panel_uv[pair:pair+2]
        for i, color in enumerate(mesh.color_attributes.new(
                name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data):
            color.color = (*colors[i*3:i*3+3], 1.0)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = origin
        obj.data.materials.append(material)
        scene.collection.objects.link(obj)

    assert len(scene.objects) == len(sections)
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/cosmic-hyperdrive-shell.ts"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "cosmic-runtime-hyperdrive.blend"), compress=True)
    print(f"Saved {len(sections)} curved sections, {sum(len(o.data.polygons) for o in scene.objects)} triangles.")


if __name__ == "__main__":
    build()
