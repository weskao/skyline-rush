from collections import Counter
from pathlib import Path
import bpy, hashlib, json, math, os, sys
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
from mathutils import Vector

def stable(x):return tuple(round(v,6) for v in x)
def guid(path):
 b=path.read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def payload(o):
 m=o.data;m.calc_loop_triangles()
 p=[tuple(o.matrix_world@v.co) for v in m.vertices]
 t=[tuple(f.vertices) for f in m.loop_triangles]
 uv=[tuple(x.uv) for x in m.uv_layers.active.data] if m.uv_layers.active else []
 return p,t,uv
def shape(source,shipping):
 n0,t0,u0=payload(source);n1,t1,u1=payload(shipping)
 def keyed(pts):
  source={stable(v):v for v in pts};positions=list(source.values())
  k=KDTree(len(positions))
  for i,p in enumerate(positions):k.insert(p,i)
  k.balance()
  return positions,k
 v0,k0=keyed(n0);v1,k1=keyed(n1)
 def sides(p,k):
  m=[k.find(v) for v in p]
  return [i for _,i,_ in m],max(d for _,_,d in m)
 direct,vert1=sides(n1,k0);back,vert0=sides(n0,k1);own,_=sides(n0,k0)
 def tri_set(indices, triangles):
  return Counter(tuple(sorted(indices[t] for t in x)) for x in triangles if len({indices[t] for t in x})==3)
 a=tri_set(own,t0);b=tri_set(direct,t1)
 def bb(verts):return [[min(v[i] for v in verts) for i in range(3)],[max(v[i] for v in verts) for i in range(3)]]
 def areas(verts,triangles):
  x=[(Vector(verts[j])-Vector(verts[i])).cross(Vector(verts[k])-Vector(verts[i])).length/2 for i,j,k in triangles]
  return sum(x)
 b0=bb(n0);b1=bb(n1)
 # UV-corner comparison: compare native candidates at the same closest geometric vertex; tiling, seams are preserved in signature.
 mapped={}
 for loop in source.data.loops:
  if u0:mapped.setdefault(own[loop.vertex_index],set()).add(u0[loop.index])
 uv_delta=[]
 for loop in shipping.data.loops:
  if u1 and direct[loop.vertex_index] in mapped:
   uv_delta.append(min(math.dist(u1[loop.index],u) for u in mapped[direct[loop.vertex_index]]))
 # Probe every triangulation discrepancy beyond a same-name nearest-vertex witness.
 def delta_triangles(verts, ids, raw, target, reference_verts, reference_triangles):
  bvh=BVHTree.FromPolygons(reference_verts,reference_triangles,all_triangles=True)
  kept=target.copy();result=[]
  for i,j,k in raw:
   key=tuple(sorted(ids[t] for t in (i,j,k)))
   if len(set(key))<3:
    continue
   if kept[key]>0:
    kept[key]-=1
    continue
   x,y,z=map(Vector,(verts[i],verts[j],verts[k]))
   if (y-x).cross(z-x).length<1e-12:
    continue
   points=[(x+y+z)/3,(x+y)/2,(y+z)/2,(z+x)/2]
   distance=max(bvh.find_nearest(p)[3] for p in points)
   result.append(distance)
  return {'surfaces':len(result),'maxCentroidOrMidEdgeMetres':max(result,default=0)}
 deltas=None
 if a!=b:
  deltas={'native':delta_triangles(n0,own,t0,b,n1,t1),'shipping':delta_triangles(n1,direct,t1,a,n0,t0)}
 return {
 'nativeMeshDatablock':source.data.name,
 'nativeVertexCount':len(n0),'shippingVertexCount':len(n1),'nativeTriangleCount':len(t0),'shippingTriangleCount':len(t1),
 'nativeBounds':b0,'shippingBounds':b1,'boundsError':max(abs(x-y) for a2,b2 in zip(b0,b1) for x,y in zip(a2,b2)),
 'nativeMaxNearestVertexMetres':vert0,'shippingMaxNearestVertexMetres':vert1,
 'nativeToShippingUnmatchedTriangleCount':sum((a-b).values()),'shippingToNativeUnmatchedTriangleCount':sum((b-a).values()),
 'areaNative':areas(n0,t0),'areaShipping':areas(n1,t1),'UVNativeLoopCount':len(u0),'UVShippingLoopCount':len(u1),
 'uvMaxNearestCorner':max(uv_delta,default=None),'uvOutsidePoint001':sum(d>.001 for d in uv_delta),
 'nativeTransform':list(map(list,source.matrix_world)),'shippingTransform':list(map(list,shipping.matrix_world)),
 'nonmatchingSurfaceProbe':deltas,'nativeMaterials':[m.name for m in source.data.materials],'shippingMaterials':[m.name for m in shipping.data.materials]
 }
def mats(seq):
 return {m.name:[{'image':node.image.name,'filepath':Path(node.image.filepath).name,'color':node.image.colorspace_settings.name,'packed':bool(node.image.packed_file),'loadedDimensions':list(node.image.size)}
   for node in m.node_tree.nodes if node.type=='TEX_IMAGE' and node.image] for m in seq if m.node_tree}
res={}
for kit, native_pin in [('city','8afa3990fafc5456505290904573d7232d9312b3'),('landmarks','509152408aca6fbb877f2c30fb830abca751df6d')]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 master=(Path(os.environ['NEON_NATIVE_MASTER_DIR'])/f'neon-{kit}.blend' if 'NEON_NATIVE_MASTER_DIR' in os.environ else Path(f'assets-src/neon-{kit}/neon-{kit}.blend')).resolve()
 shipping=(Path(os.environ['NEON_NATIVE_PREVIEW_GLB_DIR'])/f'neon-{kit}.editable-import.glb').resolve()
 assert guid(master)==native_pin
 bpy.ops.import_scene.gltf(filepath=str(shipping))
 ship={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
 ship_mat=mats(set(m for o in ship.values() for m in o.data.materials))
 with bpy.data.libraries.load(str(master),link=False) as (i,o):o.objects=list(i.objects)
 native={}
 for obj in o.objects:
  if obj:
   bpy.context.scene.collection.objects.link(obj)
   if obj.type=='MESH':
    raw=obj.name.rsplit('.',1)[0] if obj.name.rsplit('.',1)[-1].isdigit() else obj.name
    assert raw not in native
    native[raw]=obj
 bpy.context.view_layer.update()
 assert set(ship)==set(native),(kit,set(ship)^set(native))
 res[kit]={'nativeGitBlob':native_pin,'shippingMaterials':ship_mat,'nativeMaterials':mats(set(m for o in native.values() for m in o.data.materials)),
           'pieces':{name:shape(native[name],ship[name]) for name in sorted(ship)}}
 print(kit,len(ship),flush=True)
Path(sys.argv[sys.argv.index('--')+1]).write_text(json.dumps(res,indent=2))
