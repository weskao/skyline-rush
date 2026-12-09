"""Bake the five editable outcrops from the exact in-game right terrain geometry."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
code = """
import {appendMonsoonSkybridgeOutcrops} from './src/courses/monsoon-skybridge-outcrops.ts';
const p=[],c=[],f=[];
const {stations}=appendMonsoonSkybridgeOutcrops(6960,7440,1,p,c,f);
if(p.length!==stations.length*54||f.length!==stations.length*84)throw Error('Unexpected authored outcrop topology');
console.log(JSON.stringify(stations.map(([s,side],i)=>({
  s,side,p:p.slice(i*54,(i+1)*54),c:c.slice(i*54,(i+1)*54),f:f.slice(i*84,(i+1)*84).map(x=>x-i*18)
}))));
"""
tiles = json.loads(run(["node", "--input-type=module", "-e", code],
                       cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
material = bpy.data.materials.new("Rain-lit basalt · Monsoon outcrop vertex colors")
material.use_nodes = True
nodes = material.node_tree.nodes
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .86
palette = nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
scene = bpy.context.scene
for tile in tiles:
    s, side, p, c, f = (tile[k] for k in ("s", "side", "p", "c", "f"))
    xyz = [(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])]
    origin = xyz[0]
    name = f"Monsoon skybridge outcrop · {s:05d} m"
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
assert len(tiles) == 5
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/monsoon-skybridge-outcrops.ts"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"monsoon-runtime-skybridge-outcrops.blend"),compress=True)
print(len(tiles), "editable skybridge outcrops", sum(len(o.data.polygons) for o in scene.objects), "triangles")
