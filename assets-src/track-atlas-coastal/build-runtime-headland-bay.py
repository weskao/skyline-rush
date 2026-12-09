"""Export the authored Coastal Horizon terrain from the exact race mesh buffers."""
import argparse
import json
import sys
from pathlib import Path
from subprocess import run
import bpy

here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument("--full-route",action="store_true")
parser.add_argument("--output",type=Path,default=here/"coastal-headland-bay-race.blend")
args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
source="""
import {coastalHeadlandTints} from './src/coastal-windward-headland.ts';
import {createSceneryKit,SCENERY_CHUNK_METRES as CHUNK} from './src/world-tour-scenery.js';
import {COASTAL_PATH_FROM as FROM,COASTAL_PATH_TO as TO,coastalBayPathSites} from './src/coastal-bay-path.ts';
const kit=createSceneryKit(), out=[];
const windows=[['Lighthouse approach',11,14],['Headland',24,39],
  ['Seawall approaches',40,54],['Sheltered bay and runout',55,87]];
if(process.argv[1]==='true')windows.push(['Start embankments',0,10],['Outer headland',15,23]);
for(const [sector,start,end] of windows){
  for(let chunk=start;chunk<=end;chunk++){
    const root=kit.terrain('coastal',chunk,false,true);
    for (const [side,bank] of root.children.entries()){
      const g=bank.geometry, m=bank.material.color.toArray();
      const start=chunk*CHUNK,end=start+CHUNK,rows=g.attributes.position.count/4;
      const path=side===1&&end>FROM&&start<TO ? [...coastalBayPathSites(start,end,rows,[1])] : null;
      // Use the finite course palette without packing the two standalone
      // banks. The anchors still come from their own editable archive.
      const tints=coastalHeadlandTints(start,end,side===0?-1:1,rows,true);
      out.push({sector,chunk,side,path,positions:[...g.attributes.position.array],
        colors:[...tints.array].map((component,i)=>component*m[i%3]),
        triangles:[...g.index.array]});
      g.dispose();
    }
  }
}
kit.dispose();
console.log(JSON.stringify(out));
"""
banks=json.loads(run(['node','--input-type=module','-e',source,str(args.full_route).lower()],cwd=here.parent.parent,
                     text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
material=bpy.data.materials.new('Cliffs and dunes · race vertex colors')
material.use_nodes=True
shader=material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.89
shader.inputs['Metallic'].default_value=.035
palette=material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name='AtlasColor'
material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])
# Preserve the game path coordinates on an editable UV layer. Eevee/Cycles evaluate
# the same curve and tint; software WebGL alone uses derivative-width AA.
path_material=material.copy()
path_material.name='Sheltered bay · footpath over the race bank'
nodes,links=path_material.node_tree.nodes,path_material.node_tree.links
base=nodes.get('Principled BSDF')
vertex=next(node for node in nodes if node.type=='VERTEX_COLOR')
uv=nodes.new('ShaderNodeUVMap')
uv.uv_map='AtlasCoastalPath'
axis=nodes.new('ShaderNodeSeparateXYZ')
links.new(uv.outputs['UV'],axis.inputs[0])
def math(op,a,b=0):
    node=nodes.new('ShaderNodeMath')
    node.operation=op
    for i,value in enumerate((a,b)):
        if isinstance(value,(int,float)): node.inputs[i].default_value=value
        else: links.new(value,node.inputs[i])
    return node.outputs[0]
def ramp(value,low,high):
    node=nodes.new('ShaderNodeMapRange')
    node.interpolation_type='SMOOTHSTEP'
    node.clamp=True
    for i,v in enumerate((low,high,0,1),1): node.inputs[i].default_value=v
    links.new(value,node.inputs[0])
    return node.outputs[0]
station,lateral=axis.outputs['X'],axis.outputs['Y']
wind=math('SUBTRACT',station,6730)
first=math('MULTIPLY',3.4,math('SINE',math('MULTIPLY',wind,.016)))
second=math('MULTIPLY',1.1,math('SINE',math('ADD',math('MULTIPLY',wind,.036),.7)))
center=math('ADD',26.7,math('ADD',first,second))
offset=math('ABSOLUTE',math('SUBTRACT',lateral,center))
fade=math('MULTIPLY',ramp(station,6730,6840),math('SUBTRACT',1,ramp(station,10150,10280)))
sand=math('MULTIPLY',fade,math('SUBTRACT',1,ramp(offset,1.07,1.59)))
tread=math('ADD',.88,math('MULTIPLY',.12,math('SINE',
    math('ADD',math('MULTIPLY',wind,.066),math('MULTIPLY',lateral,.63)))))
sand_color=nodes.new('ShaderNodeVectorMath')
sand_color.operation='SCALE'
sand_color.inputs['Vector'].default_value=(.226,.188,.123)
links.new(tread,sand_color.inputs['Scale'])
mix=nodes.new('ShaderNodeMixRGB')
links.new(math('MULTIPLY',.71,sand),mix.inputs[0])
links.new(vertex.outputs['Color'],mix.inputs[1])
links.new(sand_color.outputs['Vector'],mix.inputs[2])
links.new(mix.outputs[0],base.inputs['Base Color'])
collections={}
vertices=triangles=0
for bank in banks:
    key=bank['sector']
    if key not in collections:
        collections[key]=bpy.data.collections.new(key)
        scene.collection.children.link(collections[key])
    name=f"{key} · {bank['chunk']*120:05d} m · {['inland','seaward'][bank['side']]}"
    p,c,f=(bank[k] for k in ('positions','colors','triangles'))
    xyz=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    origin=xyz[0]
    pts=[tuple(v-o for v,o in zip(point,origin)) for point in xyz]
    faces=list(zip(f[::3],f[1::3],f[2::3]))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],faces)
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender changed the runtime geometry: {name}')
    mesh.update()
    assert (len(mesh.vertices),len(mesh.polygons))==(len(pts),len(faces))
    layer=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for vertex,rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3])):
        vertex.color=(*rgb,1)
    obj=bpy.data.objects.new(name,mesh)
    collections[key].objects.link(obj)
    obj.location=origin
    if bank['path'] is not None:
        coords=bank['path']
        assert len(coords)==len(mesh.vertices)*2
        layer=mesh.uv_layers.new(name='AtlasCoastalPath')
        for loop in mesh.loops:
            i=loop.vertex_index*2
            layer.data[loop.index].uv=coords[i:i+2]
        mesh.materials.append(path_material)
    else:
        mesh.materials.append(material)
    vertices+=len(pts)
    triangles+=len(faces)

scene.unit_settings.system='METRIC'
scene['runtime_source']='src/world-tour-scenery.js'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()),compress=True)
print(f'{len(banks)} terrain banks, {vertices} runtime vertices and {triangles} triangles')
