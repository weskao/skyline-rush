"""Save editable Stormline substation matrices and per-instance race colors."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
code="""
import {Color} from 'three';
import {STORMLINE_MEGACITY} from './src/courses/stormline-megacity.ts';
import {stormlineRoadLength,sampleStormlineRoad} from './src/courses/stormline-course-graph.ts';
import {stormlineSubstationAnchors,stormlineSubstationParts} from './src/courses/stormline-substation.ts';
const result=[];
for(const id of ['final-interchange','skyline-finish']){
  const width=STORMLINE_MEGACITY.edges.find(x=>x.id===id).width;
  for(const s of stormlineSubstationAnchors(id,stormlineRoadLength(id))){
    const parts=stormlineSubstationParts(id,[s],width,sampleStormlineRoad);
    for(const [tier,items] of Object.entries(parts)){
      result.push({id,s,tier,boxes:items.map(p=>({matrix:p.matrix.toArray(),color:new Color(p.color).toArray()}))});
    }
  }
}
console.log(JSON.stringify(result));
"""
data=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
bpy.ops.mesh.primitive_cube_add(size=1)
sample=bpy.context.object
mesh=sample.data
mesh.name='Shared race unit cube'
material=bpy.data.materials.new('Station structures · instance tint')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.28
shader.inputs['Metallic'].default_value=.58
node=material.node_tree.nodes.new('ShaderNodeObjectInfo')
material.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
mesh.materials.append(material)
bpy.data.objects.remove(sample,do_unlink=True)

collections={}
for section in data:
    key=f"{section['id']} · {section['s']:04d} m"
    if key not in collections:
        collections[key]=bpy.data.collections.new(key)
        scene.collection.children.link(collections[key])
    dst=bpy.data.collections.new(section['tier'])
    collections[key].children.link(dst)
    for i,box in enumerate(section['boxes']):
        obj=bpy.data.objects.new(f"{section['tier']} {i+1:03d}",mesh)
        dst.objects.link(obj)
        arr=box['matrix']
        tr=Matrix(tuple(tuple(arr[col*4+row] for col in range(4)) for row in range(4)))
        obj.matrix_world=basis@tr@inverse
        obj.color=(*box['color'],1)
assert len(scene.objects)==sum(len(section['boxes']) for section in data)
scene.unit_settings.system='METRIC'
scene['runtime_source']='src/courses/stormline-substation.ts'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'stormline-runtime-substations.blend'),compress=True)
print(f'{len(collections)} placed yards, {len(scene.objects)} editable boxes sharing one mesh')
