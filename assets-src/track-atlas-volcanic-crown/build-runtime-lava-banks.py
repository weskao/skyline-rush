"""Export the actual Volcanic Crown lava banks or descent kerbs."""
import json
import sys
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
kerbs = "--descent-kerbs" in sys.argv
code = """
import {volcanicEdgeLength} from './src/courses/volcanic-crown.ts';
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from './src/courses/volcanic-crown-scene.ts';
const entries=[];
const kerbs=process.argv[1]==='kerbs';
const ids=kerbs?['ground-7','ground-8','ground-9']:['ground-4','ground-5','ground-6'];
for(const id of ids){
  for(let i=0;i*VOLCANIC_CHUNK_METERS<volcanicEdgeLength(id);i++){
    const chunk=createVolcanicCrownChunk(id,i,'low');
    try {
      for(const side of kerbs?['left','right']:['right']){
        const {geometry:g}=chunk.group.getObjectByName(side+'-terrain');
        const start=g.userData[kerbs?'descentKerbStart':'lavaBankStart'];
        if(!Number.isInteger(start)){if(kerbs)continue;throw Error('Missing native bank geometry');}
        const vertices=Array.from(g.attributes.position.array.slice(start*3));
        const colors=Array.from(g.attributes.color.array.slice(start*3));
        const faces=[];
        for(let f=0;f<g.index.array.length;f+=3){
          const a=g.index.array[f],b=g.index.array[f+1],c=g.index.array[f+2];
          const n=Number(a>=start)+Number(b>=start)+Number(c>=start);
          if(n===3)faces.push(a-start,b-start,c-start);
          else if(n!==0)throw Error('Exported triangle contains an original shoulder vertex');
        }
        entries.push({edge:id,i,side,vertices,colors,faces});
      }
    } finally {chunk.dispose();}
  }
}
console.log(JSON.stringify(entries));
"""
entries = json.loads(run(["node", "--input-type=module", "-e", code, "kerbs" if kerbs else "banks"],
                         cwd=here.parent.parent, check=True, capture_output=True, text=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Volcanic shoulder · native palette")
material.use_nodes = True
nodes = material.node_tree.nodes
surface = nodes.get("Principled BSDF")
surface.inputs["Roughness"].default_value = .94
palette = nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], surface.inputs["Base Color"])

collections = {}
for item in entries:
    edge, i, points, colors, faces = (item[k] for k in ("edge", "i", "vertices", "colors", "faces"))
    if edge not in collections:
        sector = bpy.data.collections.new(edge)
        scene.collection.children.link(sector)
        collections[edge] = sector
    coords = [(x, -z, y) for x, y, z in zip(points[::3], points[1::3], points[2::3])]
    origin = coords[0]
    name = f"{edge} · {i:02d} {item['side']} " + ("descent kerbs" if kerbs else "lava banks")
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(p[k]-origin[k] for k in range(3)) for p in coords], [],
                     list(zip(faces[::3], faces[1::3], faces[2::3])))
    assert not mesh.validate()
    mesh.update()
    for j, paint in enumerate(mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data):
        paint.color = (*colors[j*3:j*3+3], 1.0)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = origin
    obj.data.materials.append(material)
    collections[edge].objects.link(obj)

assert len(collections) == 3 and len(entries) == len(scene.objects)
scene["runtime_source"] = "src/courses/" + ("volcanic-descent-kerbs.ts" if kerbs else "volcanic-lava-banks.ts")
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
file = "volcanic-crown-runtime-descent-kerbs.blend" if kerbs else "volcanic-crown-runtime-lava-banks.blend"
bpy.ops.wm.save_as_mainfile(filepath=str(here / file), compress=True)
print(f"Saved {len(entries)} shoulder meshes, {sum(len(o.data.polygons) for o in scene.objects)} triangles.")
