"""Build the editable edges of the actual Volcanic Crown lava channel."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {volcanicEdgeLength} from './src/courses/volcanic-crown.ts';
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from './src/courses/volcanic-crown-scene.ts';
const entries=[];
for(const id of ['ground-4','ground-5','ground-6']){
  for(let i=0;i*VOLCANIC_CHUNK_METERS<volcanicEdgeLength(id);i++){
    const chunk=createVolcanicCrownChunk(id,i,'low');
    try {
      const {geometry:g}=chunk.group.getObjectByName('right-terrain');
      const start=g.userData.lavaBankStart;
      if(!Number.isInteger(start))throw Error('Missing native bank geometry');
      const vertices=Array.from(g.attributes.position.array.slice(start*3));
      const colors=Array.from(g.attributes.color.array.slice(start*3));
      const faces=Array.from(g.index.array).filter(n=>n>=start).map(n=>n-start);
      if(faces.length%3)throw Error('Bank triangle shares a shoulder vertex');
      entries.push({edge:id,i,vertices,colors,faces});
    } finally {chunk.dispose();}
  }
}
console.log(JSON.stringify(entries));
"""
entries = json.loads(run(["node", "--input-type=module", "-e", code],
                         cwd=here.parent.parent, check=True, capture_output=True, text=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Volcanic basalt · riverbank strata")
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
    name = f"{edge} · {i:02d} lava banks"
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
scene["runtime_source"] = "src/courses/volcanic-lava-banks.ts"
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "volcanic-crown-runtime-lava-banks.blend"), compress=True)
print(f"Saved {len(entries)} lava bank chunks, {sum(len(o.data.polygons) for o in scene.objects)} triangles.")
