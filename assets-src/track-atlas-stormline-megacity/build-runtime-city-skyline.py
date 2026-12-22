"""Export editable towers from the exact Stormline race instance matrices."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
SOURCE = """
import { Color, Matrix4, Scene } from 'three';
import { createStormlineRaceScene } from './src/stormline-megacity-race-scene.ts';
const world = createStormlineRaceScene(new Scene());
const matrix = new Matrix4(), paint = new Color(), placements = [];
let prototype;
world.group.traverse(batch => {
  if (!batch.isInstancedMesh || !batch.name.startsWith('stormline:buildings:')) return;
  const facet = batch.geometry.getAttribute('atlasStormFacade');
  if (!facet) return;
  const geometry = batch.geometry;
  prototype ??= {
    xyz:[...geometry.getAttribute('position').array], uv:[...geometry.getAttribute('uv').array],
    index:[...geometry.index.array],
  };
  const edge = batch.name.slice('stormline:buildings:'.length);
  for(let i=0;i<batch.count;i++) {
    const columns = facet.getX(i);
    if (!columns) continue; // the yard already has its own model, with no window lattice
    batch.getMatrixAt(i,matrix);
    batch.getColorAt(i,paint);
    placements.push({edge,matrix:matrix.toArray(),base:paint.multiply(batch.material.color).toArray(),
      cols:Math.abs(columns),floors:facet.getY(i),seed:facet.getZ(i)});
  }
});
world.dispose();
console.log(JSON.stringify({prototype,placements}));
"""
data = json.loads(run(["node", "--input-type=module", "-e", SOURCE], cwd=HERE.parent.parent,
                      text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
proto = data["prototype"]
xyz, uv, index = proto["xyz"], proto["uv"], proto["index"]
mesh = bpy.data.meshes.new("Stormline tower shell · shared race mesh")
mesh.from_pydata(list(zip(xyz[::3],[-n for n in xyz[2::3]],xyz[1::3])), [],
                 list(zip(index[::3],index[1::3],index[2::3])))
assert not mesh.validate()
mesh.update()
facades = mesh.uv_layers.new(name="RuntimeFacadeUV")
for loop in mesh.loops:
    i=loop.vertex_index*2
    facades.data[loop.index].uv=uv[i:i+2]
facades.active_render = True
material = bpy.data.materials.new("Stormline towers · tint and window preview")
material.use_nodes = True
nodes, links = material.node_tree.nodes, material.node_tree.links
surface = nodes.get("Principled BSDF")
surface.inputs["Roughness"].default_value = .64
object_info = nodes.new("ShaderNodeObjectInfo")
links.new(object_info.outputs["Color"],surface.inputs["Base Color"])
coords = nodes.new("ShaderNodeUVMap")
coords.uv_map = "RuntimeFacadeUV"
windows = nodes.new("ShaderNodeTexBrick")
windows.inputs["Scale"].default_value = 15
windows.inputs["Brick Width"].default_value = 1.1
windows.inputs["Row Height"].default_value = .55
windows.inputs["Mortar Size"].default_value = .065
windows.offset = 0
windows.inputs["Color1"].default_value = (.02,.11,.16,1)
windows.inputs["Color2"].default_value = (.115,.085,.036,1)
links.new(coords.outputs["UV"],windows.inputs["Vector"])
links.new(windows.outputs["Color"],surface.inputs["Emission Color"])
surface.inputs["Emission Strength"].default_value = .13
mesh.materials.append(material)
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse = basis.inverted()
sections = {}
for i, item in enumerate(data["placements"],1):
    edge = item["edge"]
    if edge not in sections:
        group = bpy.data.collections.new(f"Tower shells · {edge}")
        scene.collection.children.link(group)
        sections[edge] = group
    part = bpy.data.objects.new(f"Skyline · {edge} · {i:03d}",mesh)
    sections[edge].objects.link(part)
    flat = item["matrix"]
    matrix = Matrix(tuple(tuple(flat[c*4+r] for c in range(4)) for r in range(4)))
    part.matrix_world = basis @ matrix @ inverse
    part.color = (*item["base"],1)
    part["facade_columns"], part["facade_floors"] = item["cols"], item["floors"]
    part["facade_seed"], part["race_edge_id"] = item["seed"], edge
assert len(bpy.data.meshes)==1 and len(data["placements"])>100
assert all(part["facade_floors"]>=8 for part in scene.objects)
scene["runtime_source"] = "src/stormline-megacity-race-scene.ts"
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"stormline-runtime-skyline.blend"),compress=True)
print(f"{len(data['placements'])} exact storm tower placements across {len(sections)} race edges")
