"""Export the editable concrete sea parapet from the exact runtime vertices."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
code = r"""
import {windwardCoastalParapet} from './src/coastal-windward-parapet.ts';
const rows=[];
for(let start=3000;start<4200;start+=120){
 const {points,colors,faces}=windwardCoastalParapet(start,start+120);
 if(faces.length)rows.push({start,points,colors,faces});
}
console.log(JSON.stringify(rows));
"""

def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code],
                         cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)

if __name__ == "__main__":
    chunks = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material = bpy.data.materials.new("Coastal windward storm wall vertex colors")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .89
    palette = nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    material.node_tree.links.new(palette.outputs["Color"],shader.inputs["Base Color"])
    scene = bpy.context.scene
    for chunk in chunks:
        positions, rgb, faces = (chunk[k] for k in ("points","colors","faces"))
        xyz = [(x,-z,y) for x,y,z in zip(positions[::3],positions[1::3],positions[2::3])]
        origin = xyz[0]
        name = f"Coastal windward storm wall · {chunk['start']:05d} m"
        geometry = bpy.data.meshes.new(name)
        geometry.from_pydata([tuple(x-y for x,y in zip(p,origin)) for p in xyz], [],
                            list(zip(faces[::3],faces[1::3],faces[2::3])))
        assert not geometry.validate()
        geometry.update()
        for vertex, rgb in zip(geometry.color_attributes.new(
            name="AtlasColor",type="FLOAT_COLOR",domain="POINT").data,zip(rgb[::3],rgb[1::3],rgb[2::3]),strict=True):
            vertex.color = (*rgb,1)
        geometry.materials.append(material)
        piece = bpy.data.objects.new(name,geometry)
        piece.location = origin
        piece["windward_parapet_chunk_m"] = chunk["start"]
        scene.collection.objects.link(piece)
    assert 8 <= len(chunks) <= 11
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/coastal-windward-parapet.ts"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/"coastal-runtime-windward-parapet.blend"),compress=True)
    print(len(chunks),"editable storm wall chunks",sum(len(o.data.polygons) for o in scene.objects),"triangles")
