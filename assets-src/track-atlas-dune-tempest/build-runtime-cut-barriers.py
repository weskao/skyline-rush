"""Export the exactly placed Dune descent walls, without the surrounding road mesh."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {duneCutBarriers} from './src/courses/dune-cut-barriers.ts';
import {PLAYABLE_COURSE_GRAPH as graph} from './src/courses/dune-tempest-runtime-adapter.ts';
import {sampleRoute,routeLength} from './src/course-route-frame.ts';
const sections={};
for(const id of ['rock-gate-descent','canyon-approach']){
  const distance=routeLength(graph,id), {width}=graph.edges.find(e=>e.id===id);
  const points=[], faces=[];
  const {colors}=duneCutBarriers(id,0,distance,distance,width,
    (edge,s)=>sampleRoute(graph,edge,s),points,faces);
  sections[id]={points,faces,colors};
}
console.log(JSON.stringify(sections));
"""
sections = json.loads(run(["node", "--input-type=module", "-e", code],
                          cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Dune cut wall · Race colors")
material.use_nodes = True
shader = material.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = 1
palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])

for edge, data in sections.items():
    collection = bpy.data.collections.new(edge)
    scene.collection.children.link(collection)
    source, indices, colors = (data[key] for key in ("points", "faces", "colors"))
    name = f"{edge} · shoulder walls and reflectors"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in zip(source[::3], source[1::3], source[2::3])],
                     [], list(zip(indices[::3], indices[1::3], indices[2::3])))
    assert not mesh.validate(verbose=True)
    mesh.update()
    for i, color in enumerate(mesh.color_attributes.new(
            name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data):
        color.color = (*colors[i*3:i*3+3], 1.0)
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    collection.objects.link(obj)
    print(f"{edge}: {len(mesh.vertices)} vertices, {len(mesh.polygons)} triangles")

scene["runtime_source"] = "src/courses/dune-cut-barriers.ts"
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "dune-tempest-runtime-cut-barriers.blend"), compress=True)
