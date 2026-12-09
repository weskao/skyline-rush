"""Extract the exact continuous right-hand terrain apron used at the Canyon finish."""
import json
from pathlib import Path
from subprocess import run
import bpy

here=Path(__file__).resolve().parent
code="""
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {createCanyonFinishShelfGeometry} from './src/canyon-finish-shelf.ts';
const route=classicRoadRoute('canyon'),g=createCanyonFinishShelfGeometry(route,route.elevation);
console.log(JSON.stringify({p:[...g.attributes.position.array], c:[...g.attributes.color.array], f:[...g.index.array]}));
g.dispose();
"""
data=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
p,c,f=(data[k] for k in ('p','c','f'))
points=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
origin=points[0]
verts=[tuple(v-o for v,o in zip(p,origin)) for p in points]
faces=list(zip(f[::3],f[1::3],f[2::3]))
bpy.ops.wm.read_factory_settings(use_empty=True)
mesh=bpy.data.meshes.new('Canyon right-hand finish apron')
mesh.from_pydata(verts,[],faces)
if mesh.validate() or len(mesh.polygons)!=len(faces):
    raise ValueError('Unexpected terrain change on Blender import')
colors=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
for vertex,rgb in zip(colors.data,zip(c[::3],c[1::3],c[2::3])):
    vertex.color=(*rgb,1)
material=bpy.data.materials.new('Baked sandstone strata')
material.use_nodes=True
nodes=material.node_tree.nodes
shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.96
color=nodes.new('ShaderNodeVertexColor')
color.layer_name='AtlasColor'
material.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
mesh.materials.append(material)
obj=bpy.data.objects.new('Finish apron · 7.550–10.220 km',mesh)
obj.location=origin
scene=bpy.context.scene
scene.collection.objects.link(obj)
scene['runtime_source']='src/canyon-finish-shelf.ts'
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'canyon-runtime-finish-shelf.blend'),compress=True)
print(len(mesh.vertices),'race vertices,',len(mesh.polygons),'triangular faces')
