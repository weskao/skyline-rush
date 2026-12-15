"""Export the granite walls, rack-rail bed, gallery, portals or overhead line from Alpine Rail Pass race meshes."""
import json
import sys
from pathlib import Path
from runpy import run_path
from subprocess import run
import bpy

here=Path(__file__).resolve().parent
mode=next((name for flag,name in [("--descent-valley","valley"),("--chute-scree","scree"),("--rack-catenary","catenary"),("--descent-parapets","descent"),("--rack-portals","portals"),("--rack-gallery","gallery"),("--rack-bed","rack")]
           if flag in sys.argv),"granite")
source="""
import {createSceneryKit,SCENERY_CHUNK_METRES as step} from './src/world-tour-scenery.js';
import {appendAlpineDescentValley} from './src/alpine-descent-valley.ts';
import {TERRAIN_VISTAS} from './src/world-tour-terrain-profile.js';
import {ALPINE_SCREE_RANGE,appendAlpineChuteScree} from './src/alpine-chute-scree.ts';
import {ALPINE_DESCENT_PARAPETS} from './src/alpine-descent-parapet.ts';
import {ALPINE_RACK_FROM,ALPINE_RACK_TO,appendAlpineRackBed} from './src/alpine-rack-bed.ts';
import {ALPINE_GALLERY,appendAlpineRackGallery} from './src/alpine-rack-gallery.ts';
import {ALPINE_RACK_PORTALS,appendAlpineRackPortals} from './src/alpine-rack-portals.ts';
import {ALPINE_CABLE_RANGES,appendAlpineRackCatenary} from './src/alpine-rack-catenary.ts';
const kit=createSceneryKit(), out=[], mode=process.argv[1];
const valley=TERRAIN_VISTAS.alpine[1];
const windows={valley:[valley.from,valley.to],scree:ALPINE_SCREE_RANGE,rack:[ALPINE_RACK_FROM,ALPINE_RACK_TO],gallery:ALPINE_GALLERY,
  catenary:[ALPINE_CABLE_RANGES[0][0],ALPINE_CABLE_RANGES.at(-1)[1]],portals:[ALPINE_RACK_PORTALS[0].back,ALPINE_RACK_PORTALS[1].back],granite:[120,3120],
  descent:[ALPINE_DESCENT_PARAPETS[0][0],ALPINE_DESCENT_PARAPETS.at(-1)[1]]};
const [first,last]=windows[mode];
const from=Math.floor(first/step),to=Math.ceil(last/step);
const names={valley:'Distant Alpine valley',scree:'Chute scree',catenary:'Alpine rack catenary',rack:'Rack rail bed',gallery:'Rack rail snow canopy',portals:'Rack rail portal',granite:'Granite retaining walls',descent:'Descent parapet'};
for(let chunk=from;chunk<to;chunk++){
  // Granite toe pigment is finite-only; opt in only at the three affected archival chunks.
  const frostToe=mode==='granite'&&chunk>=7&&chunk<=9;
  const root=kit.terrain('alpine',chunk,false,true,null,false,frostToe);
  for(const [side,bank] of root.children.entries()){
    const g=bank.geometry, m=bank.material.color.toArray();
    if(mode==='valley'){
      if(side){
        const prefix=g.userData.baseTerrainVertices;
        const positions=Array.from(g.attributes.position.array.slice(0,prefix*3));
        const colors=Array.from(g.attributes.color.array.slice(0,prefix*3)),triangles=[];
        appendAlpineDescentValley(positions,triangles,colors,chunk*step,(chunk+1)*step,1);
        if(triangles.length)out.push({sector:names[mode],chunk,side,positions:positions.slice(prefix*3),
          colors:colors.slice(prefix*3).map((v,i)=>v*m[i%3]),triangles:triangles.map(i=>i-prefix)});
      }
      g.dispose();
      continue;
    }
    if(mode==='scree'){
      const positions=[],colors=[],triangles=[];
      appendAlpineChuteScree(positions,triangles,colors,chunk*step,(chunk+1)*step,side?1:-1,false);
      if(triangles.length)out.push({sector:names[mode],chunk,side,positions,colors:colors.map((v,i)=>v*m[i%3]),triangles});
      g.dispose();
      continue;
    }
    const gallery=[], portals=[], cables=[], total=g.attributes.position.count;
    if(mode!=='granite'&&mode!=='descent'){
      appendAlpineRackGallery(gallery,[],[],chunk*step,(chunk+1)*step,side?1:-1,false);
      appendAlpineRackPortals(portals,[],[],chunk*step,(chunk+1)*step,side?1:-1,false);
      appendAlpineRackCatenary(cables,[],[],chunk*step,(chunk+1)*step,side?1:-1,false);
    }
    const portalStart=total-portals.length/3, galleryStart=portalStart-gallery.length/3, cableStart=galleryStart-cables.length/3;
    const cut=mode==='catenary'?cableStart:mode==='portals'?portalStart:mode==='gallery'?galleryStart:g.userData.baseTerrainVertices;
    const limit=mode==='catenary'?galleryStart:mode==='portals'?total:mode==='gallery'?portalStart:cableStart;
    if(limit>cut){
      const triangles=[];
      for(let i=0;i<g.index.count;i+=3){
        const face=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
        if(Math.max(...face)<cut||Math.min(...face)>=limit)continue;
        if(Math.min(...face)<cut||Math.max(...face)>=limit)throw Error('Runtime face crosses the scenery cut');
        triangles.push(...face.map(v=>v-cut));
      }
      const station=[];
      if(mode==='rack'){
        const v=[], fascia=[];
        appendAlpineRackBed(v,[],[],chunk*step,(chunk+1)*step,side?1:-1,false,fascia);
        for(const [first,a,b] of fascia)for(let j=0;j<4;j++){
          const i=first+j;
          for(let k=0;k<3;k++)
            if(g.attributes.position.array[(cut+i)*3+k]!==Math.fround(v[i*3+k]))
              throw Error('Rack fascia export no longer starts at canonical source cut');
          station.push([i,(j%2?b:a)+2]);
        }
      }
      out.push({sector:names[mode],chunk,side,station,
        positions:[...g.attributes.position.array.slice(cut*3,limit*3)],
        colors:[...g.attributes.color.array.slice(cut*3,limit*3)].map((component,i)=>component*m[i%3]),triangles});
    }
    g.dispose();
  }
}
kit.dispose();
console.log(JSON.stringify(out));
"""
banks=json.loads(run(['node','--input-type=module','-e',source,mode],cwd=here.parent.parent,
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
if mode=='rack':
    preview=run_path(str(here / 'rack-fascia-preview.py'))
    preview['install_preview'](material)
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
scene['runtime_source']={'valley':'src/alpine-descent-valley.ts','scree':'src/alpine-chute-scree.ts','catenary':'src/alpine-rack-catenary.ts','rack':'src/alpine-rack-bed.ts','gallery':'src/alpine-rack-gallery.ts',
                         'portals':'src/alpine-rack-portals.ts','granite':'src/alpine-granite-terrain.ts',
                         'descent':'src/alpine-descent-parapet.ts'}[mode]
bpy.context.preferences.filepaths.save_version=0
file={'valley':'alpine-runtime-descent-valley.blend','scree':'alpine-runtime-chute-scree.blend','catenary':'alpine-runtime-rack-catenary.blend','rack':'alpine-runtime-rack-bed.blend','gallery':'alpine-runtime-rack-gallery.blend',
      'portals':'alpine-runtime-rack-portals.blend','granite':'alpine-runtime-granite.blend',
      'descent':'alpine-runtime-descent-parapets.blend'}[mode]
bpy.ops.wm.save_as_mainfile(filepath=str(here/file),compress=True)
print(f'{len(banks)} terrain sections, {vertices} runtime vertices and {triangles} triangles')
