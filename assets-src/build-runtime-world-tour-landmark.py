"""Export linked, editable Blender landmarks from the World Tour runtime kit."""
import json
import sys
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
kind = args[0] if len(args) else "office"
outputs = {
    "office": ("Office", "taipei", "taipei-runtime-office.blend"),
    "gate": ("Cheng'en Gate", "taipei", "taipei-runtime-gate.blend"),
    "temple": ("Market temple", "taipei", "taipei-runtime-temple.blend"),
    "cosmic-gate": ("Cosmic flight gate", "cosmic", "cosmic-runtime-flight-gate.blend"),
    "alpine-snowbreaks": ("Alpine snowbreak", "alpine", "alpine-runtime-snowbreaks.blend"),
}
label, track, file = outputs[kind]
code = """
import { makeLandmark } from './src/world-tour-landmarks.js';
import { officeFlagBendBasis, OFFICE_FLAG_RATE } from './src/taipei-office-flag.ts';
import {detailPlan} from './src/world-tour-scene.js';
import {createSceneryKit,terrainHeight} from './src/world-tour-scenery.js';
const kind=process.argv[1], meshes={}, parts=[], blocks=new Map(), roots=[];
const kit=kind==='alpine-snowbreaks'?createSceneryKit():null;
if(kit){
  for(let chunk=0;chunk<84;chunk++){
    for(const item of detailPlan('alpine',chunk,'high')){
      if(item.kind!=='snowbreak')continue;
      const root=kit.build('alpine',item.kind,item.size);
      kit.place(root,'alpine',item.distance,item.side*item.offset,
        terrainHeight('alpine',item.distance,item.side,item.offset));
      roots.push({root, zone:item.side===1?'Right slope':'Left slope', prefix:item.distance.toFixed(1)+' m'});
    }
  }
}else roots.push({root:makeLandmark(kind),zone:null,prefix:''});
for(const {root,zone,prefix} of roots){
  root.updateMatrixWorld(true);
  for(const child of root.children){
    const { geometry:g, material:m } = child;
    const key = g.uuid+m.uuid;
    if(!blocks.has(key)){
      const id = blocks.size;
      blocks.set(key,id);
      meshes[id] = {
        points: [...g.attributes.position.array],
        triangles: g.index ? [...g.index.array] : Array.from({length:g.attributes.position.count},(_,i)=>i),
        color:m.color.toArray(),roughness:m.roughness,metalness:m.metalness,
        emission:child.name==='taipei-temple-paper-lantern' ? [.65,.19,.025] : m.emissive.toArray(),
        strength:child.name==='taipei-temple-paper-lantern' ? .6 : m.emissiveIntensity,
        ...(kind==='temple' && /^taipei-(swept-eave|temple-paper-lantern)$/.test(child.name)
          ? {uv:Array.from({length:g.attributes.uv.count},(_,i)=>[g.attributes.uv.getX(i),
            g.attributes.uv.getY(i)-(child.name==='taipei-temple-paper-lantern'?2:0)])} : {}),
        ...(kind==='office' && /^taipei-office-flag-(field|canton|sun)$/.test(child.name)
          ? { flagBend: Array.from({length:g.attributes.position.count},(_,i)=>officeFlagBendBasis(g.attributes.uv.getX(i)-2)),
              flagRate: OFFICE_FLAG_RATE } : {}),
      };
    }
    parts.push({group:blocks.get(key),name:child.name||prefix,zone,matrix:child.matrixWorld.toArray()});
  }
}
kit?.dispose();
console.log(JSON.stringify({meshes,parts}));
"""
data = json.loads(run(['node','--input-type=module','-e',code,kind],cwd=here.parent,
                      capture_output=True,text=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
unbasis = basis.inverted()
linked = {}
for key,spec in data['meshes'].items():
    xyz = spec['points']
    verts = [(x,-z,y) for x,y,z in zip(xyz[::3],xyz[1::3],xyz[2::3])]
    ix = spec['triangles']
    name = f'{label} shared element {int(key)+1:02}'
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],list(zip(ix[::3],ix[1::3],ix[2::3])))
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender changed {name}')
    mesh.update()
    assert len(mesh.vertices)==len(verts) and len(mesh.polygons)*3==len(ix)
    if 'uv' in spec:
        uv_layer = mesh.uv_layers.new(name='Temple surface')
        for loop in mesh.loops:
            uv_layer.data[loop.index].uv = spec['uv'][loop.vertex_index]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*spec['color'],1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*spec['color'],1)
    shader.inputs['Roughness'].default_value = spec['roughness']
    shader.inputs['Metallic'].default_value = spec['metalness']
    shader.inputs['Emission Color'].default_value = (*spec['emission'], 1)
    shader.inputs['Emission Strength'].default_value = spec['strength']
    mesh.materials.append(mat)
    linked[key] = mesh
scene = bpy.context.scene
zones = {}
for i,part in enumerate(data['parts']):
    array = part['matrix']
    transform = Matrix(tuple(tuple(array[c*4+r] for c in range(4)) for r in range(4)))
    obj = bpy.data.objects.new(f"{part['name'] or label + ' trim'} · {i+1:03}",linked[str(part['group'])])
    zone=part["zone"]
    if zone and zone not in zones:
        zones[zone]=bpy.data.collections.new(zone)
        scene.collection.children.link(zones[zone])
    (zones[zone] if zone else scene.collection).objects.link(obj)
    obj.matrix_world = basis @ transform @ unbasis
    spec = data['meshes'][str(part['group'])]
    if 'flagBend' in spec and not obj.data.shape_keys:
        origin = obj.shape_key_add(name='Reference still')
        rate = spec['flagRate']
        for k, name, factor in [(0, 'Wind cosine', 'cos(t)-1'), (1, 'Wind sine', 'sin(t)')]:
            key = obj.shape_key_add(name=name)
            key.slider_min = -2
            for vertex, start, weights in zip(key.data, origin.data, spec['flagBend']):
                vertex.co.y = start.co.y - weights[k]  # Three Z maps to negative Blender Y.
            driver = key.driver_add('value').driver
            phase = f'((frame-1)*{rate}/{scene.render.fps})'
            driver.expression = factor.replace('(t)', f'({phase})')
scene['runtime_source'] = ('src/alpine-hillside-structures.ts' if kind == 'alpine-snowbreaks'
                           else 'src/world-tour-landmarks.js')
scene['runtime_landmark'] = kind
scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / f'track-atlas-{track}' / file),compress=True)
print(f"{len(scene.objects)} editable objects, {len(linked)} shared mesh datablocks")
