import sys,pathlib,json,math,hashlib,bpy
data=json.loads(pathlib.Path(sys.argv[-1]).read_text())
def ax(p):return (p[0],-p[2],p[1])
def err(a,b):return math.dist(a,b)
road=bpy.data.objects['Classic Coast ribbon · 0–5184 m'].data
src=data['road']
assert len(road.vertices)==len(src['positions'])//3==866
assert len(road.polygons)==len(src['index'])//3==864
errors=[]
for i,v in enumerate(road.vertices):
 errors.append(err(v.co,ax(src['positions'][i*3:i*3+3])))
 assert road.attributes['atlas_station'].data[i].value==data['rowStation'][i//2]
for i,p in enumerate(road.polygons):
 assert list(p.vertices)==src['index'][i*3:i*3+3]
for l in road.loops:
 assert tuple(road.uv_layers.active.data[l.index].uv)==tuple(src['uv'][l.vertex_index*2:l.vertex_index*2+2])
for key,mats in data['matrices'].items():
 me=bpy.data.objects[key].data
 assert len(me.vertices)==8*len(mats) and len(me.polygons)==6*len(mats)
 for i,M in enumerate(mats):
  for k,(a,b,c) in enumerate((x,y,z) for z in [-.5,.5] for y in [-.5,.5] for x in [-.5,.5]):
   target=ax([M[j]*a+M[4+j]*b+M[8+j]*c+M[12+j] for j in range(3)])
   errors.append(err(me.vertices[8*i+k].co,target))
for entry in data['boats']:
 b=entry['boat'];name=f"{entry['slot']}/{entry['index']} {b['piece']}"
 obj=bpy.data.objects[name];spline=obj.data.splines[0]
 assert len(spline.points)==64 and spline.use_cyclic_u
 assert obj['master_node']==b['piece'] and obj['plan_seconds_per_lap']==b['period']
 for p,x in zip(spline.points,entry['p64']):errors.append(err(p.co[:3],ax(x)))
assert len(data['boats'])==51
for row in data['runout']:
 p=bpy.data.objects[f"World continuation {row['s']:.0f} m"]
 errors.append(err(p.location, ax(row['p'])))
for gate in data['flight']['gates']:
 p=bpy.data.objects[f"Air corridor gate {gate['s']} m"]
 assert len(p.data.splines[0].points)==4
 for i,j in enumerate([0,1,3,2]):
  errors.append(err(p.data.splines[0].points[i].co[:3],ax(gate['points'][j])))
libs={}
for l in bpy.data.libraries:
 p=pathlib.Path(bpy.path.abspath(l.filepath))
 assert p.is_file() and l.filepath.startswith('//../')
 libs[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
assert len(libs)==3
assert max(errors)<.0005,max(errors)
images=[]
for i in bpy.data.images:
 if i.source!='FILE' or i.packed_file:continue
 f=pathlib.Path(bpy.path.abspath(i.filepath,library=i.library))
 assert i.library is not None and i.filepath.startswith('//textures/'),i.name
 source=pathlib.Path(bpy.path.abspath(i.library.filepath)).parent
 assert f.is_file() and f.resolve().is_relative_to((source/'textures').resolve()),i.name
 check=bpy.data.images.load(str(f),check_existing=False)
 dims=list(check.size)
 assert min(dims)>0 and max(dims)<=1024,(i.name,dims)
 del check
 images.append({'path':str(pathlib.Path('assets-src')/source.name/'textures'/f.name),
                'dimensions':dims,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()})
assert len(images)==17
print('COAST-LAYOUT '+json.dumps({'native':'assets-src/coastal-highway/'+pathlib.Path(bpy.data.filepath).name,'maxErrorMetres':max(errors),'rows':433,
 'roadTriangles':864,'loops':51,'flightSlabs':42,'nativeLinks':libs,'resolvedNativeImages':images}))
