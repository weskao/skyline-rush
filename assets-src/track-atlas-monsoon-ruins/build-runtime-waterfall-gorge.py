"""Extract the exact opaque gorge, lips, basins, and three UV water sheets."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
code="""
import assert from 'node:assert/strict';
import {Matrix4} from 'three';
import {createMonsoonRuinsChunk} from './src/courses/monsoon-ruins-scene.ts';
import {dressMonsoonGorge} from './src/courses/monsoon-gorge.ts';
import {setMonsoonDrainQuality} from './src/courses/monsoon-terrain-mesh.ts';
const chunk=createMonsoonRuinsChunk({from:6720,to:6790});
chunk.group.updateMatrixWorld(true);
const p=[],c=[],f=[];
dressMonsoonGorge(6720,6790,1,p,c,f);
const terrain=chunk.group.children.find(m=>m.name==='monsoon-jungle-river-valley-terrain').material.color;
const parts=[{name:'Layered basalt gorge',p,f,uv:[],colors:Array.from({length:p.length/3},(_,i)=>
  [c[i*3]*terrain.r,c[i*3+1]*terrain.g,c[i*3+2]*terrain.b]),
  water:false,matrix:new Matrix4().toArray()}];
const names=['waterfall basalt ledge','misty-waterfall-plunge-basin','animated-waterfall-cascade'];
chunk.group.traverse(m=>{
  if(!names.includes(m.name))return;
  const g=m.geometry,p=g.attributes.position,c=g.attributes.color;
  const tint=m.material.color??{r:.26,g:.56,b:.60};
  parts.push({name:m.name,p:[...p.array],f:g.index?[...g.index.array]:Array.from({length:p.count},(_,i)=>i),
    uv:g.attributes.uv?.array ? [...g.attributes.uv.array] : [],
    colors:Array.from({length:p.count},(_,i)=>[tint.r*(c?.getX(i)??1),tint.g*(c?.getY(i)??1),tint.b*(c?.getZ(i)??1)]),
    water:m.name!=='waterfall basalt ledge',matrix:m.matrixWorld.toArray()});
});
// The review snapshot uses the actual Medium/High dry edge. Match the
// isolated stock basalt vertices to their packed owner before applying tier styling.
const banks=chunk.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
assert.equal(banks.length,2);
setMonsoonDrainQuality(banks,false);
const stock=Float32Array.from(p), matches=[];
assert.equal(stock.length,140*3);
for(const bank of banks){
  const buffer=bank.geometry.attributes.position.array;
  for(let i=0;i+stock.length<=buffer.length;i+=3){
    if(buffer[i]===stock[0]&&buffer[i+1]===stock[1]&&buffer[i+2]===stock[2]&&
       stock.every((v,j)=>v===buffer[i+j]))matches.push({buffer,i});
  }
}
assert.equal(matches.length,1,'unique packed basalt surface required');
setMonsoonDrainQuality(banks,true);
const {buffer,i}=matches[0];
const live=buffer.slice(i,i+stock.length);
assert.equal(Array.from({length:140},(_,v)=>v).filter(v=>
  [0,1,2].some(j=>live[v*3+j]!==stock[v*3+j])).length,10,'only the dry outer edge is edited');
parts[0].p=[...live];
console.log(JSON.stringify(parts));
chunk.dispose();
"""
parts=json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                     text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
materials={}
for water in [False,True]:
    mat=bpy.data.materials.new('Water sheet preview · UV retained' if water else 'Basalt · runtime vertex colors')
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.36 if water else .95
    if water:
        shader.inputs['Alpha'].default_value=.58
        shader.inputs['Transmission Weight'].default_value=.18
    palette=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    palette.layer_name='AtlasColor'
    mat.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])
    materials[water]=mat
for part in parts:
    p,f=part['p'],part['f']
    verts=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    faces=list(zip(f[::3],f[1::3],f[2::3]))
    mesh=bpy.data.meshes.new(part['name'])
    mesh.from_pydata(verts,[],faces)
    if mesh.validate() or len(mesh.polygons)!=len(faces):
        raise ValueError(f"Blender changed the geometry of {part['name']}")
    layer=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for entry,rgb in zip(layer.data,part['colors']):
        entry.color=(*rgb,1)
    if part['uv']:
        layer=mesh.uv_layers.new(name='UVMap')
        for loop in mesh.loops:
            i=loop.vertex_index*2
            layer.data[loop.index].uv=part['uv'][i:i+2]
    mesh.update()
    obj=bpy.data.objects.new(part['name'],mesh)
    scene.collection.objects.link(obj)
    values=part['matrix']
    world=Matrix(tuple(tuple(values[column*4+row] for column in range(4)) for row in range(4)))
    obj.matrix_world=basis@world@inverse
    mesh.materials.append(materials[part['water']])
scene.unit_settings.system='METRIC'
scene['runtime_source']='src/courses/monsoon-gorge.ts; src/courses/monsoon-terrain-mesh.ts'
scene['terrain_quality']='Medium/High dry basalt rim; live Low keeps the original profile'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'monsoon-runtime-waterfall-gorge.blend'),compress=True)
print(f'{len(parts)} editable pieces with vertex colors and waterfall UVs')
