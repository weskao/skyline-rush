"""Export the broken bridge and ravine already rendered by Canyon Skyway."""
import json
from pathlib import Path
from subprocess import run
import bpy

here=Path(__file__).resolve().parent
code="""
import {Scene,Vector3} from 'three';
import {createCanyonBridgeScenery} from './src/canyon-bridge-scenery.ts';
import {classicRoadRoute} from './src/classic-road-routes.ts';
const scene=new Scene(), kit=createCanyonBridgeScenery(scene);
kit.update(classicRoadRoute('canyon'),3750,new Vector3());
const g=scene.getObjectByName('Canyon broken bridge structure').geometry;
console.log(JSON.stringify({p:[...g.attributes.position.array],c:[...g.attributes.color.array],
  f:[...g.index.array], bridge:g.userData.bridgeStructuralVertices, piers:g.userData.pierBodySpans, fascia:g.userData.fasciaPatinaSpans}));
kit.dispose();
"""
data=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
p,c,f=(data[k] for k in ('p','c','f'))
points=list(zip(p[::3],p[1::3],p[2::3]))
cut=data['bridge']
faces=[tuple(f[i:i+3]) for i in range(0,len(f),3)]
if any(min(face)<cut<=max(face) for face in faces):
    raise ValueError('Unexpected face joining the two editable groups')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
material=bpy.data.materials.new('Canyon bridge and strata · baked color')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.95
palette=material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])
for name,lo,hi in [('Broken bridge spans and piers',0,cut),('Ravine walls and floor',cut,len(points))]:
    verts=[(x,-z,y) for x,y,z in points[lo:hi]]
    origin=verts[0]
    local=[tuple(p-o for p,o in zip(v,origin)) for v in verts]
    tris=[tuple(i-lo for i in face) for face in faces if lo<=face[0]<hi]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(local,[],tris)
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender changed the runtime mesh: {name}')
    mesh.update()
    assert (len(mesh.vertices),len(mesh.polygons))==(len(local),len(tris))
    layer=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for i,item in enumerate(layer.data,lo):
        item.color=(*c[i*3:i*3+3],1)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    if lo == 0:
        fascia=obj.vertex_groups.new(name="Deck fascia · runoff patina")
        fascia.add([i for row in data["fascia"] for i in range(row["from"],row["to"])],1,'REPLACE')
        for pier in data['piers']:
            group=obj.vertex_groups.new(name=f"Concrete pier · {pier['station']:04d} m")
            group.add(list(range(pier['from'],pier['to'])),1,'REPLACE')

    obj.location=origin
    mesh.materials.append(material)
scene.unit_settings.system='METRIC'
scene['runtime_source']='src/canyon-bridge-scenery.ts'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'canyon-runtime-bridge-ravine.blend'),compress=True)
print(f'{len(scene.objects)} editable meshes, {len(points)} race vertices and {len(faces)} triangles')
