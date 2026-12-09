"""Export the editable seaward supports from the exact runtime geometry."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
code = """
import {appendCoastalHeadlandAnchors} from './src/coastal-headland-anchors.ts';
const p=[],f=[];
const {stations,colors:c}=appendCoastalHeadlandAnchors(2900,4700,p,f);
if(p.length!==stations.length*72||f.length!==stations.length*108)throw Error('Unexpected authored foot topology');
console.log(JSON.stringify(stations.map((s,i)=>({
  s,p:p.slice(i*72,(i+1)*72),c:c.slice(i*72,(i+1)*72),f:f.slice(i*108,(i+1)*108).map(x=>x-i*24)
}))));
"""
tiles = json.loads(run(["node", "--input-type=module", "-e", code],
                       cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
material = bpy.data.materials.new("Coastal headland anchor vertex colors")
material.use_nodes = True
nodes = material.node_tree.nodes
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .86
palette = nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
scene = bpy.context.scene
for tile in tiles:
    s, p, c, f = (tile[k] for k in ("s", "p", "c", "f"))
    xyz = [(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])]
    origin = xyz[0]
    name = f"Coastal headland anchor · {s:05d} m"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(a-b for a,b in zip(point,origin)) for point in xyz], [],
                     list(zip(f[::3], f[1::3], f[2::3])))
    assert not mesh.validate()
    mesh.update()
    for vertex, color in zip(mesh.color_attributes.new(
            name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data, zip(c[::3],c[1::3],c[2::3])):
        vertex.color = (*color, 1)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = origin
    scene.collection.objects.link(obj)
assert len(tiles) == 10
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/coastal-headland-anchors.ts"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"coastal-runtime-headland-anchors.blend"),compress=True)
print(len(tiles), "editable cliff-side anchors", sum(len(o.data.polygons) for o in scene.objects), "triangles")
