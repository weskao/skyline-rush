"""Export the Monsoon roadside drains from the runtime vertex/color generator."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
code = """
import {appendMonsoonVergeDrain,MONSOON_DRAIN_WINDOWS} from './src/courses/monsoon-verge-drain.ts';
const tiles=[];
for(const [start,end,side] of MONSOON_DRAIN_WINDOWS)for(let s=Math.floor(start/240)*240;s<end;s+=240){
  const p=[], c=[], f=[];
  appendMonsoonVergeDrain(Math.max(s,start),Math.min(s+240,end),side,p,c,f);
  if(f.length)tiles.push({s,side,p,c,f});
}
console.log(JSON.stringify(tiles));
"""
tiles = json.loads(run(["node", "--input-type=module", "-e", code],
                       cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
material = bpy.data.materials.new("Wet stone · Monsoon drain vertex colors")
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
    name = f"Monsoon rain drain · {s:05d} m · {'left' if side<0 else 'right'}"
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
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/monsoon-verge-drain.ts"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"monsoon-runtime-rain-drains.blend"),compress=True)
print(len(tiles), "editable wet stone drain sections", sum(len(o.data.polygons) for o in scene.objects), "triangles")
