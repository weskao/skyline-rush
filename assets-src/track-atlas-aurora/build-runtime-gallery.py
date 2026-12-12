"""Export the exact Aurora avalanche-gallery geometry in editable bays."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import { classicRoadRoute } from './src/classic-road-routes.ts';
import { createAuroraGalleryGeometry } from './src/aurora-gallery.ts';
const g=createAuroraGalleryGeometry(classicRoadRoute('aurora')), sides=[];
const indices=g.index.array,p=g.attributes.position.array,c=g.attributes.color.array;
let from=0;
for(const to of [...g.userData.bayEnds,indices.length]){
  const faces=Array.from(indices.slice(from,to)), first=Math.min(...faces), last=Math.max(...faces)+1;
  sides.push({points:Array.from(p.slice(first*3,last*3)),colors:Array.from(c.slice(first*3,last*3)),faces:faces.map(i=>i-first)});
  from=to;
}
g.dispose();console.log(JSON.stringify(sides));
"""
bays = json.loads(run(["node", "--input-type=module", "-e", code],
                      cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Avalanche shelter · concrete, snow and fittings")
material.use_nodes = True
shader = material.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .88
palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
for i, section in enumerate(bays):
    p, c, t = (section[k] for k in ("points", "colors", "faces"))
    pts = [(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    anchor = pts[0]
    name = f"Gallery bay {i+1:02d}" if i<len(bays)-1 else "End lintels and snow banks"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v[j]-anchor[j] for j in range(3)) for v in pts], [],
                     list(zip(t[::3],t[1::3],t[2::3])))
    assert not mesh.validate()
    mesh.update()
    for j, color in enumerate(mesh.color_attributes.new(
            name="AtlasColor",type="FLOAT_COLOR",domain="POINT").data):
        color.color = (*c[j*3:j*3+3],1)
    obj=bpy.data.objects.new(name,mesh)
    obj.location=anchor
    mesh.materials.append(material)
    scene.collection.objects.link(obj)
assert len(scene.objects)==17
scene["runtime_source"]="src/aurora-gallery.ts"
scene.unit_settings.system="METRIC"
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"aurora-runtime-gallery.blend"),compress=True)
print(f"Saved {len(bays)-1} bays and end lintels · {sum(len(o.data.polygons) for o in scene.objects)} triangles.")
