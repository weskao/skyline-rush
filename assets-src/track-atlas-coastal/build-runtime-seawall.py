"""Capture the same reusable sea-wall boxes and world placements visible in the race."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
code="""
import {createSceneryKit, SCENERY_CHUNK_METRES, terrainHeight} from './src/world-tour-scenery.js';
import {detailPlan} from './src/world-tour-scene.js';
import {buildCoastalSeaWall} from './src/coastal-seawall.ts';
import {Group, Mesh, BoxGeometry} from 'three';
const cube=new BoxGeometry();
const box=(group,color,x,y,z,w,h,d)=>{
  const mesh=new Mesh(cube,kit.material(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh);
  return mesh;
};
const kit=createSceneryKit(), out=[];
const id='coastal';
for(let chunk=Math.floor(4700/SCENERY_CHUNK_METRES);chunk*SCENERY_CHUNK_METRES<6650;chunk++){
  for(const item of detailPlan(id,chunk,'high',true)){
    if(item.kind!=='sea-wall'||item.side!==1||item.distance<4700||item.distance>=6650)continue;
    const {distance,side,offset,size}=item;
    const group=new Group();group.name=item.kind;group.scale.setScalar(size);buildCoastalSeaWall(group,box);
    kit.place(group,id,distance,side*offset,terrainHeight(id,distance,side,offset));
    group.updateMatrixWorld(true);
    out.push({distance,parts:group.children.map(({name,matrixWorld,material})=>({
      name,matrix:matrixWorld.toArray(),color:material.color.toArray()
    }))});
  }
}
console.log(JSON.stringify(out));kit.dispose();
"""
walls=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                     text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.ops.mesh.primitive_cube_add(size=1)
prototype=bpy.context.object
mesh=prototype.data
mesh.name='Shared sea-wall unit block'
material=bpy.data.materials.new('Sea-wall shared runtime color')
material.use_nodes=True
nodes=material.node_tree.nodes
info=nodes.new('ShaderNodeObjectInfo')
shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.72
material.node_tree.links.new(info.outputs['Color'],shader.inputs['Base Color'])
mesh.materials.append(material)
bpy.data.objects.remove(prototype,do_unlink=True)
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
for wall in walls:
    d=wall['distance']
    collection=bpy.data.collections.new(f'Sea-side wall · {d:.2f} m')
    scene.collection.children.link(collection)
    for part in wall['parts']:
        obj=bpy.data.objects.new(part['name'] or 'Concrete block',mesh)
        collection.objects.link(obj)
        raw=part['matrix']
        transform=Matrix(tuple(tuple(raw[col*4+row] for col in range(4)) for row in range(4)))
        obj.matrix_world=basis@transform@inverse
        obj.color=(*part['color'],1)
        obj['race_station_m']=d
scene['runtime_source']='src/coastal-seawall.ts'
scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'coastal-runtime-seawall.blend'),compress=True)
print(len(walls),'seawall placements,',len(scene.objects),'linked concrete blocks')
