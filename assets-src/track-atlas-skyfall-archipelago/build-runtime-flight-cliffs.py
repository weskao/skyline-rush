"""Save the six native, safely placed Skyfall takeoff/landing cliff meshes."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {Group} from 'three';
import {SKYFALL_COURSE,getSkyfallEdgeLength} from './src/courses/skyfall-archipelago.ts';
import {addSkyfallGapPlinths} from './src/courses/skyfall-gap-plinths.ts';
const entries={};
for(const edge of SKYFALL_COURSE.edges.filter(e=>e.mode==='air')){
  const group=new Group(), length=getSkyfallEdgeLength(edge.id);
  entries[edge.id]=[];
  for(const [start,end] of [[0,edge.gaps[0].from],[edge.gaps[0].to,length]]){
    addSkyfallGapPlinths(group,edge.id,start,end);
    if(group.children.length!==1)throw Error('Expected one plinth per pad');
    const mesh=group.children[0], geometry=mesh.geometry;
    entries[edge.id].push({
      points:Array.from(geometry.attributes.position.array),
      colors:Array.from(geometry.attributes.color.array),
      faces:Array.from(geometry.index.array)
    });
    geometry.dispose();mesh.material.dispose();group.clear();
  }
}
console.log(JSON.stringify(entries));
"""
entries = json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                         text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Skyfall flight cliffs · race vertex colors")
material.use_nodes = True
shader = material.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .98
palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])

for edge, pads in entries.items():
    collection = bpy.data.collections.new(edge)
    scene.collection.children.link(collection)
    for kind, data in zip(("Takeoff", "Landing"), pads):
        points, indices, colors = (data[key] for key in ("points", "faces", "colors"))
        position = [(x, -z, y) for x, y, z in zip(points[::3], points[1::3], points[2::3])]
        origin = tuple(sum(p[i] for p in position)/len(position) for i in range(3))
        local = [tuple(p[i]-origin[i] for i in range(3)) for p in position]
        name = f"{edge} · {kind} cliff"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(local, [], list(zip(indices[::3], indices[1::3], indices[2::3])))
        assert not mesh.validate(verbose=True)
        mesh.update()
        for i, color in enumerate(mesh.color_attributes.new(
                name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data):
            color.color = (*colors[i*3:i*3+3], 1.0)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = origin
        obj.data.materials.append(material)
        collection.objects.link(obj)

assert len(scene.objects) == 6
scene["runtime_source"] = "src/courses/skyfall-gap-plinths.ts"
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "skyfall-runtime-flight-cliffs.blend"), compress=True)
