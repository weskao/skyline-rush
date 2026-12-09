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
import {createSceneryKit} from './src/world-tour-scenery.js';
const kit=createSceneryKit(), out=[];
const windows=[['Lighthouse approach',11,14],['Headland',24,39],['Sheltered bay and runout',55,87]];
if(process.argv[1]==='true')windows.push(['Start embankments',0,10],['Outer headland',15,23],['Seawall approaches',40,54]);
for(const [sector,start,end] of windows){
  for(let chunk=start;chunk<=end;chunk++){
    const root=kit.terrain('coastal',chunk,false,true);
    for (const [side,bank] of root.children.entries()){
      const g=bank.geometry, m=bank.material.color.toArray();
      out.push({sector,chunk,side,positions:[...g.attributes.position.array],
        colors:[...g.attributes.color.array].map((component,i)=>component*m[i%3]),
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
    mesh.materials.append(material)
    vertices+=len(pts)
    triangles+=len(faces)

scene.unit_settings.system='METRIC'
scene['runtime_source']='src/world-tour-scenery.js'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()),compress=True)
print(f'{len(banks)} terrain banks, {vertices} runtime vertices and {triangles} triangles')
