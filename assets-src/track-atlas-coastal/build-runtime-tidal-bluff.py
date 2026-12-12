"""Editable sea-facing bluff, extracted from the same right bank strips rendered in the game."""
import json
from pathlib import Path
from subprocess import run
import bpy

here=Path(__file__).resolve().parent
script="""
import { createSceneryKit, SCENERY_CHUNK_METRES as CHUNK } from './src/world-tour-scenery.js';
const kit=createSceneryKit(),data=[];
for(let c=40;c<54;c++){
  const g=kit.terrain('coastal',c,false,false,null,true,true).children[0].geometry;
  const base=8*11, index=[...g.index.array], triangles=[];
  for(let i=0;i<index.length;i+=3){
    const p=index.slice(i,i+3);
    if(p.every(x=>x>=base))triangles.push(p.map(x=>x-base));
  }
  data.push({station:c*CHUNK,position:[...g.attributes.position.array.slice(3*base)],
    color:[...g.attributes.color.array.slice(3*base)], triangles});
  g.dispose();
}
kit.dispose(); console.log(JSON.stringify(data));
"""
rows=json.loads(run(['node','--input-type=module','-e',script],cwd=here.parent.parent,text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
collection=bpy.data.collections.new('Tidal bluff · shoreline toe')
bpy.context.scene.collection.children.link(collection)
material=bpy.data.materials.new('Tidal cliff · exact race palette')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.89
palette=material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])
for row in rows:
    pos,col=row['position'],row['color']
    points=[(x,-z,y) for x,y,z in zip(pos[::3],pos[1::3],pos[2::3])]
    assert len(points)==33 and len(row['triangles'])==40
    root=points[0]
    local=[tuple(v-o for v,o in zip(p,root)) for p in points]
    name=f"Tidal bluff · {row['station']:05d} m"
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(local,[],row['triangles'])
    mesh.update()
    layer=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for slot,rgb in zip(layer.data,zip(col[::3],col[1::3],col[2::3])):
        slot.color=(*rgb,1)
    mesh.materials.append(material)
    obj=bpy.data.objects.new(name,mesh)
    obj.location=root
    obj['offshore_bluff_station_m']=row['station']
    collection.objects.link(obj)
bpy.ops.wm.save_as_mainfile(filepath=str(here/'coastal-runtime-tidal-bluff.blend'))
print('14 tidal cliff sections, 560 triangles')
