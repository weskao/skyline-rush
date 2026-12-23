"""Export the playable flood-street's exact opaque bank and water surface."""
import json
from pathlib import Path
from subprocess import run

import bpy

here=Path(__file__).resolve().parent
code="""
import {createStormlineFloodway} from './src/courses/stormline-floodway.ts';
const asset=createStormlineFloodway();
asset.update(0,0,false,'high'); // archive the detailed upstream mouth, not the stock Low positions
const g=asset.mesh.geometry;
console.log(JSON.stringify({position:[...g.attributes.position.array],color:[...g.attributes.color.array],
  flow:[...g.attributes.stormlineFloodFlow.array], faces:[...g.index.array], basins:g.userData.catchBasins, ribs:g.userData.retainingRibs, right:g.userData.rightBank, length:asset.length}));
asset.dispose();
"""
d=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                 text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mesh=bpy.data.meshes.new('Single opaque floodway mesh')
p=d['position']
points=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
f=d['faces']
mesh.from_pydata(points,[],list(zip(f[::3],f[1::3],f[2::3])))
if mesh.validate() or len(mesh.polygons)!=len(f)//3:
    raise ValueError('Blender changed the runtime floodway topology')
colors=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
c=d['color']
for vertex,rgb in zip(colors.data,zip(c[::3],c[1::3],c[2::3])):
    vertex.color=(*rgb,1)
flow=d['flow']
mask=mesh.attributes.new('WaterMask','FLOAT','POINT')
for i,v in enumerate(mask.data):
    v.value=max(0,flow[i*3])
slope=mesh.attributes.new('ConcreteSlopeMask','FLOAT','POINT')
for i,v in enumerate(slope.data):
    v.value=max(0,-flow[i*3])
uv=mesh.uv_layers.new(name='FlowUV')
for loop in mesh.loops:
    i=loop.vertex_index*3
    uv.data[loop.index].uv=(flow[i+1]/d['length'],flow[i+2])
material=bpy.data.materials.new('Runtime concrete and water tint')
material.use_nodes=True
nodes=material.node_tree.nodes
shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.83
palette=nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])
obj=bpy.data.objects.new('Stormline floodway · banks and water',mesh)
scene.collection.objects.link(obj)
for basin in d['basins']:
    group = obj.vertex_groups.new(name=f"Catch basin · {basin['s']:04d} m")
    group.add(list(range(basin['from'], basin['to'])), 1.0, 'REPLACE')

for rib in d['ribs']:
    group = obj.vertex_groups.new(name=f"Far-bank buttress · {rib['station']:04d} m")
    group.add(list(range(rib['from'], rib['to'])), 1.0, 'REPLACE')

right = d['right']
for name, start, stop in (('Right bank under the bridge', right['from'], right['outletFrom']),
                          ('Flood outlet headwall', right['outletFrom'], right['to'])):
    group = obj.vertex_groups.new(name=name)
    group.add(list(range(start, stop)), 1.0, 'REPLACE')

mesh.materials.append(material)
scene['runtime_source']='src/courses/stormline-floodway.ts'
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'stormline-runtime-floodway.blend'),compress=True)
print(len(points),'vertices,',len(mesh.polygons),'runtime faces, vertex flow mask and UV')
