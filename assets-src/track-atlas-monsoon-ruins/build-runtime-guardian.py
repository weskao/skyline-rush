"""Extract the actual Monsoon guardian sanctuary and recessed stone relief."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
code="""
import {createMonsoonRuinsChunk} from './src/courses/monsoon-ruins-scene.ts';
const chunk=createMonsoonRuinsChunk({from:5280,to:5520});
const root=chunk.group.getObjectByName('monsoon-colossal-guardian-temple');
root.updateWorldMatrix(true,true);
const meshes=root.children.map(m=>{
  const g=m.geometry, p=g.attributes.position, c=g.attributes.color;
  const shade=m.material.color;
  return {name:m.name,p:[...p.array], f:g.index ? [...g.index.array]:Array.from({length:p.count},(_,i)=>i),
    c:Array.from({length:p.count},(_,i)=>[shade.r*(c?.getX(i)??1),shade.g*(c?.getY(i)??1),shade.b*(c?.getZ(i)??1)]),
    matrix:m.matrixWorld.toArray()};
});
console.log(JSON.stringify(meshes));
chunk.dispose();
"""
parts=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                     text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
material=bpy.data.materials.new('Guardian sanctuary · baked stone color')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.9
palette=material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])

for part in parts:
    p,f=part['p'],part['f']
    verts=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    faces=list(zip(f[::3],f[1::3],f[2::3]))
    mesh=bpy.data.meshes.new(part['name'])
    mesh.from_pydata(verts,[],faces)
    if mesh.validate(verbose=True):
        raise ValueError(f"Blender changed the runtime geometry: {part['name']}")
    mesh.update()
    assert (len(mesh.vertices),len(mesh.polygons))==(len(verts),len(faces))
    layer=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for entry,rgb in zip(layer.data,part['c']):
        entry.color=(*rgb,1)
    obj=bpy.data.objects.new(part['name'],mesh)
    scene.collection.objects.link(obj)
    values=part['matrix']
    world=Matrix(tuple(tuple(values[column*4+row] for column in range(4)) for row in range(4)))
    obj.matrix_world=basis@world@inverse
    mesh.materials.append(material)
scene.unit_settings.system='METRIC'
scene['runtime_source']='src/courses/monsoon-ruins-scene.ts'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'monsoon-guardian-race.blend'),compress=True)
print(f'{len(parts)} editable pieces, {sum(len(o.data.vertices) for o in scene.objects)} runtime vertices')
