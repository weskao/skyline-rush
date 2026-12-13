"""Export three opening crystal ridges from the actual Frostbite race geometry."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene());
const output=['crystal-sentinel-outpost','crystal-sentinels','crystal-sentinel-upper'].map(name=>{
  const mesh=race.group.getObjectByName(name).children[0], {geometry:g}=mesh;
  return {name,points:[...g.attributes.position.array], colors:[...g.attributes.color.array], faces:[...g.index.array]};
});
console.log(JSON.stringify(output));
race.dispose();
"""
data = json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                      text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
material=bpy.data.materials.new('Opaque cyan ice · mineral facets')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.32
shader.inputs['Metallic'].default_value=.12
palette=material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])

total=0
for ridge in data:
    name=ridge['name']
    p,c,f=(ridge[key] for key in ('points','colors','faces'))
    points=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    triangles=list(zip(f[::3],f[1::3],f[2::3]))
    origin=points[0]
    points=[tuple(x-anchor for x,anchor in zip(point,origin)) for point in points]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],triangles)
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender changed the runtime geometry for {name}')
    mesh.update()
    color=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for vertex,rgb in zip(color.data,zip(c[::3],c[1::3],c[2::3])):
        vertex.color=(*rgb,1)
    assert len(mesh.vertices)==len(points)==len(color.data)
    assert len(mesh.polygons)==len(triangles)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location=origin
    obj.data.materials.append(material)
    total+=len(points)
scene['runtime_source']='src/courses/frostbite-sentinel-ridges.ts'
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'frostbite-sentinel-ridges.blend'),compress=True)
print(f'{len(scene.objects)} editable ridges with {total} runtime vertices')
