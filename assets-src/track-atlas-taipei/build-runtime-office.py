"""Create a linked, editable Blender office from the runtime landmark sources."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
code = """
import { makeLandmark } from './src/world-tour-landmarks.js';
const root = makeLandmark('office'), meshes = {}, parts = [], blocks = new Map();
root.updateMatrixWorld(true);
for (const child of root.children) {
  const { geometry:g, material:m } = child;
  const key = g.uuid+m.uuid;
  if (!blocks.has(key)) {
    const id = blocks.size;
    blocks.set(key,id);
    meshes[id] = {
      points: [...g.attributes.position.array],
      triangles: g.index ? [...g.index.array] : Array.from({length:g.attributes.position.count},(_,i)=>i),
      color: m.color.toArray(), roughness:m.roughness, metalness:m.metalness,
    };
  }
  parts.push({group:blocks.get(key),name:child.name || 'Office trim', matrix:child.matrix.toArray()});
}
console.log(JSON.stringify({meshes,parts}));
"""
data = json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                      capture_output=True,text=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
unbasis = basis.inverted()
linked = {}
for key,spec in data['meshes'].items():
    xyz = spec['points']
    verts = [(x,-z,y) for x,y,z in zip(xyz[::3],xyz[1::3],xyz[2::3])]
    ix = spec['triangles']
    name = f'Office shared element {int(key)+1:02}'
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],list(zip(ix[::3],ix[1::3],ix[2::3])))
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender changed {name}')
    mesh.update()
    assert len(mesh.vertices)==len(verts) and len(mesh.polygons)*3==len(ix)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*spec['color'],1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*spec['color'],1)
    shader.inputs['Roughness'].default_value = spec['roughness']
    shader.inputs['Metallic'].default_value = spec['metalness']
    mesh.materials.append(mat)
    linked[key] = mesh
scene = bpy.context.scene
for i,part in enumerate(data['parts']):
    array = part['matrix']
    transform = Matrix(tuple(tuple(array[c*4+r] for c in range(4)) for r in range(4)))
    obj = bpy.data.objects.new(f"{part['name']} · {i+1:03}",linked[str(part['group'])])
    scene.collection.objects.link(obj)
    obj.matrix_world = basis @ transform @ unbasis
scene['runtime_source'] = 'src/world-tour-landmarks.js'
scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'taipei-runtime-office.blend'),compress=True)
print(f"{len(scene.objects)} editable objects, {len(linked)} shared mesh datablocks")
