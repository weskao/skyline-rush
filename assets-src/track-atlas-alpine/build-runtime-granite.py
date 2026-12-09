"""Export the granite walls or rack-rail bed from Alpine Rail Pass race meshes."""
import json
import sys
from pathlib import Path
from subprocess import run
import bpy

here=Path(__file__).resolve().parent
rack="--rack-bed" in sys.argv
source="""
import {createSceneryKit,SCENERY_CHUNK_METRES as step} from './src/world-tour-scenery.js';
import {ALPINE_RACK_FROM,ALPINE_RACK_TO} from './src/alpine-rack-bed.ts';
const kit=createSceneryKit(), out=[], rack=process.argv[1]==='rack';
const from=rack?Math.floor(ALPINE_RACK_FROM/step):1,to=rack?Math.ceil(ALPINE_RACK_TO/step):26;
for(let chunk=from;chunk<to;chunk++){
  const root=kit.terrain('alpine',chunk,false,true);
  for(const [side,bank] of root.children.entries()){
    const g=bank.geometry, m=bank.material.color.toArray();
    const cut=g.userData.baseTerrainVertices;
    if(g.attributes.position.count>cut){
      const triangles=[];
      for(let i=0;i<g.index.count;i+=3){
        const face=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
        if(Math.min(...face)<cut){
          if(Math.max(...face)>=cut)throw Error('Wall face crosses the terrain cut');
          continue;
        }
        triangles.push(...face.map(v=>v-cut));
      }
      out.push({sector:rack?'Rack rail bed':'Granite retaining walls',chunk,side,
        positions:[...g.attributes.position.array.slice(cut*3)],
        colors:[...g.attributes.color.array.slice(cut*3)].map((component,i)=>component*m[i%3]),triangles});
    }
    g.dispose();
  }
}
kit.dispose();
console.log(JSON.stringify(out));
"""
banks=json.loads(run(['node','--input-type=module','-e',source,'rack' if rack else 'granite'],cwd=here.parent.parent,
                     text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
material=bpy.data.materials.new('Alpine terrain structures · race vertex colors')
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
    name=f"{key} · {bank['chunk']*120:05d} m · {['left','right'][bank['side']]}"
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
scene['runtime_source']='src/alpine-rack-bed.ts' if rack else 'src/world-tour-scenery.js'
bpy.context.preferences.filepaths.save_version=0
file='alpine-runtime-rack-bed.blend' if rack else 'alpine-runtime-granite.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(here/file),compress=True)
print(f'{len(banks)} terrain sections, {vertices} runtime vertices and {triangles} triangles')
