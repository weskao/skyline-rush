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
import {Matrix4,Vector3} from 'three';
import {COASTAL_CAPE_LIFT,coastalCapeTerrace} from './src/coastal-cape-terrace.ts';
import {makeLandmark} from './src/world-tour-landmarks.js';
import {WORLD_THEMES} from './src/world-tour-themes.js';
import {trackFrame} from './src/track-paths.ts';
import {COASTAL_SEA_LEVEL} from './src/coastal-waterline.ts';
import {coastalInlandWall} from './src/coastal-retaining-wall.ts';
import {COASTAL_SLIPWAY_STATION, coastalSlipway} from './src/coastal-slipway.ts';
import {coastalHeadlandNet} from './src/coastal-headland-net.ts';
import {coastalWindwardLedges} from './src/coastal-windward-ledges.ts';
import {coastalHeadlandTints} from './src/coastal-windward-headland.ts';
import {createSceneryKit,SCENERY_CHUNK_METRES as CHUNK} from './src/world-tour-scenery.js';
import {COASTAL_PATH_FROM as FROM,COASTAL_PATH_TO as TO,coastalBayPathSites} from './src/coastal-bay-path.ts';
const kit=createSceneryKit(), out=[];
let slipway=null;
const windows=[['Lighthouse approach',10,15],['Headland',24,39],
  ['Seawall approaches',40,54],['Sheltered bay and runout',55,87]];
if(process.argv[1]==='true')windows.push(['Start embankments',0,9],['Outer headland',16,23]);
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
      const positions=[...g.attributes.position.array], triangles=[...g.index.array];
      const colors=[...tints.array].map((component,i)=>Math.fround(component*m[i%3]));
      let netStations=[], ledgeStations=[], retaining=false;
      if(side===1){
        const dock=coastalSlipway(start,end,rows,positions);
        if(dock.points.length)slipway={...dock,colors:dock.colors.map((c,i)=>Math.fround(c*m[i%3])),station:COASTAL_SLIPWAY_STATION};
      }
      if(side===0){
        const rock=coastalCapeTerrace(start,end,rows,positions,colors), first=positions.length/3;
        positions.push(...rock.points.map(Math.fround)); colors.push(...rock.colors.map(Math.fround));
        triangles.push(...rock.indices.map(i=>i+first));
        const net=coastalHeadlandNet(start,end,rows,positions), beforeNet=positions.length/3;
        positions.push(...net.points.map(Math.fround));
        colors.push(...net.colors.map(Math.fround));
        triangles.push(...net.indices.map(i=>i+beforeNet));
        netStations=net.panels;
        const ledges=coastalWindwardLedges(start,end,rows,positions);
        const beforeLedges=positions.length/3;
        positions.push(...ledges.points.map(Math.fround));
        colors.push(...ledges.colors.map(Math.fround));
        triangles.push(...ledges.indices.map(i=>i+beforeLedges));
        ledgeStations=ledges.stations;
        const wall=coastalInlandWall(start,end,rows,positions), offset=positions.length/3;
        positions.push(...wall.points.map(Math.fround));
        colors.push(...wall.colors.map((c,i)=>Math.fround(c*m[i%3])));
        triangles.push(...wall.indices.map(i=>i+offset));
        retaining=wall.points.length>0;
      }
      out.push({sector,chunk,side,path,positions,colors,triangles,baseVertices:rows*4,netStations,ledgeStations,retaining});
      g.dispose();
    }
  }
}
kit.dispose();
const compound=[]; let seaArch=null;
if(process.argv[1]==='true'){
  const theme=WORLD_THEMES.coastal, item=theme.landmarks.find(e=>e.kind==='lighthouse'), model=makeLandmark(item.kind,theme);
  const {point,right,up,forward}=trackFrame('coastal',item.at,true);
  const vx=new Vector3(...right), vy=new Vector3(...up), vz=new Vector3(...forward).negate();
  model.position.set(point.x,point.y,point.z).addScaledVector(vx,item.side*item.offset).addScaledVector(vy,COASTAL_CAPE_LIFT);
  model.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(vx,vy,vz));
  model.rotateY(-item.side*Math.PI*.5);
  model.scale.setScalar(item.scale);
  model.updateMatrixWorld(true);
  for(const [i,part] of model.children.entries()){
    const geo=part.geometry, m=part.material, pos=geo.attributes.position, p=new Vector3();
    const verts=Array.from({length:pos.count},(_,j)=>p.fromBufferAttribute(pos,j).applyMatrix4(part.matrixWorld).toArray());
    compound.push({name:part.name||geo.type, i, verts,
      faces:geo.index?[...geo.index.array]:Array.from({length:pos.count},(_,j)=>j),
      color:m.color.toArray(), emission:m.emissive.toArray(), intensity:m.emissiveIntensity,
      metallic:m.metalness, roughness:m.roughness, station:item.at, rise:COASTAL_CAPE_LIFT});
  }
  const entry=theme.landmarks.find(e=>e.kind==='arch'), arch=makeLandmark('coastal-sea-arch',theme);
  const f=trackFrame('coastal',entry.at,true), transverse=new Vector3(...f.right);
  arch.position.set(f.point.x,COASTAL_SEA_LEVEL,f.point.z).addScaledVector(transverse,entry.side*entry.offset);
  arch.position.y=COASTAL_SEA_LEVEL;
  arch.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(transverse,new Vector3(...f.up),new Vector3(...f.forward).negate()));
  arch.rotateY(-entry.side*Math.PI*.5);
  arch.scale.setScalar(entry.scale);
  arch.updateMatrixWorld(true);
  const g=arch.children[0].geometry, v=new Vector3(), pos=g.attributes.position;
  seaArch={verts:Array.from({length:pos.count},(_,j)=>v.fromBufferAttribute(pos,j).applyMatrix4(arch.matrixWorld).toArray()),
    triangles:[...g.index.array],colors:[...g.attributes.color.array],station:entry.at};
}
console.log(JSON.stringify({banks:out,compound,seaArch,slipway}));
"""
archive=json.loads(run(['node','--input-type=module','-e',source,str(args.full_route).lower()],cwd=here.parent.parent,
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
for bank in archive["banks"]:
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
    obj["base_bank_vertices"]=bank["baseVertices"]
    if bank["retaining"]:
        obj["inland_retaining_wall_m"]=bank["chunk"]*120
    if bank["netStations"]:
        obj["inland_rockfall_net_stations"]=bank["netStations"]
    if bank["ledgeStations"]:
        obj["inland_windward_ledge_stations"]=bank["ledgeStations"]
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

if archive["compound"]:
    group=bpy.data.collections.new("Lighthouse compound · runtime mesh")
    scene.collection.children.link(group)
    part_materials={}
    for part in archive["compound"]:
        name=f"Keeper compound · {part['i']:02d} · {part['name']}"
        xyz=[(x,-z,y) for x,y,z in part["verts"]]
        origin=xyz[0]
        verts=[tuple(v-o for v,o in zip(p,origin)) for p in xyz]
        idx=part["faces"]
        faces=list(zip(idx[::3],idx[1::3],idx[2::3]))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(verts,[],faces)
        if mesh.validate():
            raise ValueError(name)
        mesh.update()
        key=tuple(part["color"])
        if key not in part_materials:
            accent=bpy.data.materials.new(f"Keeper compound · paint {len(part_materials)+1}")
            accent.use_nodes=True
            accent.diffuse_color=(*key,1)
            shader=accent.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value=accent.diffuse_color
            shader.inputs["Emission Color"].default_value=(*part["emission"],1)
            shader.inputs["Emission Strength"].default_value=part["intensity"]
            shader.inputs["Metallic"].default_value=part["metallic"]
            shader.inputs["Roughness"].default_value=part["roughness"]
            part_materials[key]=accent
        mesh.materials.append(part_materials[key])
        obj=bpy.data.objects.new(name,mesh)
        obj.location=origin
        obj["kind"]="coastal_keeper"
        obj["race_station_m"]=part["station"]
        obj["lift_m"]=part["rise"]
        group.objects.link(obj)

if archive["seaArch"] is not None:
    part=archive["seaArch"]
    xyz=[(x,-z,y) for x,y,z in part["verts"]]
    origin=xyz[0]
    pts=[tuple(v-o for v,o in zip(point,origin)) for point in xyz]
    idx=part["triangles"]
    name="Natural offshore sea arch · 05060 m"
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],list(zip(idx[::3],idx[1::3],idx[2::3])))
    if mesh.validate():
        raise ValueError(name)
    mesh.update()
    layer=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
    c=part["colors"]
    for vertex,rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3])):
        vertex.color=(*rgb,1)
    mesh.materials.append(material)
    obj=bpy.data.objects.new(name,mesh)
    obj.location=origin
    obj["kind"]="coastal_natural_arch"
    obj["race_station_m"]=part["station"]
    scene.collection.objects.link(obj)

if archive["slipway"] is not None:
    dock=archive["slipway"]
    p,c,idx=(dock[k] for k in ("points","colors","indices"))
    xyz=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3],strict=True)]
    origin=xyz[0]
    verts=[tuple(v-o for v,o in zip(point,origin)) for point in xyz]
    name="Seawall concrete slipway · 06330 m"
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],list(zip(idx[::3],idx[1::3],idx[2::3],strict=True)))
    if mesh.validate():
        raise ValueError(name)
    mesh.update()
    layer=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
    for vertex,rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3],strict=True),strict=True):
        vertex.color=(*rgb,1)
    mesh.materials.append(material)
    obj=bpy.data.objects.new(name,mesh)
    obj.location=origin
    obj["kind"]="coastal_slipway"
    obj["race_station_m"]=dock["station"]
    scene.collection.objects.link(obj)

scene.unit_settings.system='METRIC'
scene['runtime_source']='src/world-tour-scenery.js'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()),compress=True)
print(f'{len(archive["banks"])} terrain banks, {vertices} runtime vertices and {triangles} triangles; {len(archive["compound"])} lighthouse pieces')
