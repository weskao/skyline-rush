"""Derive live native geometry links without changing the verified GLB comparison scene."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys
import bpy
from mathutils import Matrix

def sha(path):
 b=path.read_bytes()
 return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def err(a,b):
 return max(abs(a[r][c]-b[r][c]) for r in range(4) for c in range(4))
root=Path(__file__).resolve().parent
atlas=json.loads((root/'pinned-atlases.json').read_text())
audit=json.loads((root/'geometry-uv-evidence.json').read_text())
mode,input_path,output_path=sys.argv[sys.argv.index('--')+1:]
portable=Path(output_path).resolve().parents[2]
master_dir={kit:portable/'assets-src'/('neon-'+kit) for kit in audit}
maps={name:record for k in audit.values() for name,record in k['pieces'].items() if name.endswith('_lod0')}
kits={name:kit for kit,v in audit.items() for name in v['pieces'] if name in maps}
for a in maps.values(): a['nativeMeshDatablock']=a['nativeMeshDatablock'].removesuffix('.001')
for p,h in atlas.items():
 assert sha(portable/p)==h,p
for kit,v in audit.items():
 assert sha(master_dir[kit]/f'neon-{kit}.blend')==v['nativeGitBlob']
for name,a in maps.items():
 assert max(a['nativeMaxNearestVertexMetres'],a['shippingMaxNearestVertexMetres'])<.013
 assert a['uvOutsidePoint001']==0
 assert a['nativeMaterials'][0].removesuffix('.001')==a['shippingMaterials'][0]
 if (probe:=a['nonmatchingSurfaceProbe']):
  assert max(v['maxCentroidOrMidEdgeMetres'] for v in probe.values())<.003,(name,probe)
def static_snapshot(scene):
 nodes=[]
 for o in sorted(scene.objects,key=lambda x:x.name):
  if 'kit_piece' in o or o.name.startswith('Separate '):continue
  x={'name':o.name,'matrix':[v for row in o.matrix_world for v in row]}
  if o.type=='MESH':
   x['vertices']=[tuple(v.co) for v in o.data.vertices]
   x['faces']=[tuple(f.vertices) for f in o.data.polygons]
  if o.type=='CURVE':
   x['route']=[tuple(p.co) for sub in o.data.splines for p in sub.points]
  nodes.append(x)
 return hashlib.sha256(json.dumps(nodes,sort_keys=True).encode()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(Path(input_path).resolve()))
static_before=static_snapshot(bpy.context.scene)
if mode=='build':
 scene=bpy.context.scene
 loaded={}
 for kit,path in master_dir.items():
  relative=path/f'neon-{kit}.blend'
  with bpy.data.libraries.load(str(relative),link=True,relative=False) as (from_data,to_data):
   names=[maps[n]['nativeMeshDatablock'] for n in maps if kits[n]==kit]
   assert len(names)==len(set(names)),names
   assert set(names)<=set(from_data.meshes),set(names)-set(from_data.meshes)
   to_data.meshes=list(names)
  loaded[kit]=dict(zip(names,to_data.meshes,strict=True))
 for o in tuple(scene.objects):
  if 'kit_piece' not in o:
   continue
  original=o.matrix_world.copy();name=o['kit_piece'];a=maps[name];kit=kits[name]
  ship=Matrix(a['shippingTransform']);native=Matrix(a['nativeTransform'])
  assert abs(ship.determinant())>1e-12
  o.data=loaded[kit][a['nativeMeshDatablock']]
  o.matrix_world=original@ship.inverted()@native
  o['shipping_comparison_matrix_rows']=[v for row in original for v in row]
  o['source_role']='Live linked canonical Blender mesh and material; shipping render/quantization are separate.'
 for c in bpy.data.collections:
  if c.name.startswith('04 | Shipping'):
   c.name='04 | Linked authored city and landmarks (existing native libraries)'
 for library in bpy.data.libraries:
  current=Path(bpy.path.abspath(library.filepath)).resolve()
  kit=next((k for k,path in master_dir.items() if current==path/f'neon-{k}.blend'),None)
  assert kit is not None,current
  library.filepath=f'//../neon-{kit}/neon-{kit}.blend'
 for o in scene.objects:
  if o.name.startswith('Separate ') and 'link_kind' in o:
   o['link_kind']='Original native master linked by this derivative; independent GLB comparison scene is unchanged.'
 scene['source_flavor']='live-relative-native-links'
 scene['source_textures']='Original 11 repo-tracked JPEG/PNG atlas files, through linked library material dependencies. No duplicates.'
 scene['source_note']='This proves geometry provenance/edit linkage for native authoring, not shader or future automatic GLB shipping parity.'
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(Path(output_path).resolve()),compress=True,relative_remap=False)
else:
 assert mode=='verify'
bpy.ops.wm.open_mainfile(filepath=str(Path(output_path).resolve()))
scene=bpy.context.scene
assert scene['source_flavor']=='live-relative-native-links'
assert static_before==static_snapshot(scene),'Non-kit route/flight/runout geometry changed'
seen=Counter()
for o in scene.objects:
 if 'kit_piece' not in o:
  continue
 name=o['kit_piece'];a=maps[name];kit=kits[name]
 mesh=o.data
 assert mesh.library and mesh.library.filepath==f'//../neon-{kit}/neon-{kit}.blend',(name,mesh.library)
 assert mesh.name==a['nativeMeshDatablock'] and mesh.materials[0].library==mesh.library
 flat=o['shipping_comparison_matrix_rows']
 expected=Matrix(tuple(tuple(flat[r*4+c] for c in range(4)) for r in range(4)))@Matrix(a['shippingTransform']).inverted()@Matrix(a['nativeTransform'])
 assert err(o.matrix_world,expected)<.002,(name,err(o.matrix_world,expected))
 seen[name]+=1
assert len(seen)==35 and sum(seen.values())==4772
assert len(bpy.data.libraries)==2
seen_images={}
for m in {o.data.materials[0] for o in scene.objects if 'kit_piece' in o}:
 for n in m.node_tree.nodes:
  if n.type!='TEX_IMAGE' or not n.image:continue
  img=n.image
  resolved=Path(bpy.path.abspath(img.filepath,library=img.library)).resolve()
  path=resolved.relative_to(portable).as_posix()
  assert path in atlas and sha(resolved)==atlas[path]
  try:dims=list(img.size)
  except RuntimeError:dims=[]
  assert all(x>0 for x in dims) and len(dims)==2 and not img.packed_file,(path,dims)
  seen_images[path]=dims
assert set(seen_images)==set(atlas)
print('NEON_LIVE_NATIVE_LINKS',json.dumps({'mode':mode,'placements':sum(seen.values()),'sharedAuthoredPieces':len(seen),
 'unchangedStaticRoadFlightRunoutSha256':static_before,'libraryPaths':[x.filepath for x in bpy.data.libraries],'sourceAtlases':seen_images,'missingMaps':0,'packedMaps':0,
 'bytes':Path(output_path).stat().st_size,'sha256':hashlib.sha256(Path(output_path).read_bytes()).hexdigest()},sort_keys=True))
