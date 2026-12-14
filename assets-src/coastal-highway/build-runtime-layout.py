"""Build an editable runtime review source, not a game-loadable model."""
import bpy,sys,json,pathlib,os,math
src,out=map(lambda x:pathlib.Path(x).absolute(),sys.argv[sys.argv.index('--')+1:])
payload=json.loads(src.read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['layout_provenance']='downstream of exact Coast runtime; no export into game'
scene['runtime_id']='coast';scene['race_m']=payload['length'];scene['source_extent_m']=5184
scene['master_root_sha']='42bb6fac822af8edf60baf182f7132c1c37c3515'
scene['flight_authority']='2200..2700 x=-7.5, altitude 6±2.5; guide is not playable mesh/collision authority'
def collection(n):
 c=bpy.data.collections.new(n);scene.collection.children.link(c);return c
route=collection('01 Road and finish runout (runtime coordinates)')
marks=collection('02 Classic road markings (review geometry)')
flight=collection('03 Flight corridor (editable nonphysical guide)')
water=collection('04 Waterline and stock seasonal fleet (not a render)')
library=collection('05 Canonical library sources (hidden and independently editable)')
library.hide_viewport=True;library.hide_render=True
maps={}
def material(n,rgb):
 m=bpy.data.materials.new(n);m.diffuse_color=(*rgb,1);maps[n]=m;return m
asphalt=material('Classic asphalt datum',(.12,.15,.17))
paint=material('Centre and edge paint datum',(.76,.80,.81))
curb=material('Roadside bank datum',(.31,.37,.38))
sky=material('Flight corridor cyan guide',(.12,.61,.74))
sea=material('Stock SEA datum',(.08,.36,.52))
def axis(v):return (v[0],-v[2],v[1])
def mesh(name,col,points,faces,mat=None):
 data=bpy.data.meshes.new(name);data.from_pydata([axis(p) for p in points],[],faces);data.update()
 obj=bpy.data.objects.new(name,data);col.objects.link(obj)
 if mat:data.materials.append(mat)
 return obj
road=payload['road'];v=road['positions'];idx=road['index']
r=mesh('Classic Coast ribbon · 0–5184 m',route,[v[i:i+3] for i in range(0,len(v),3)],
       [idx[i:i+3] for i in range(0,len(idx),3)],asphalt)
uv=r.data.uv_layers.new(name='Original world-distance repeats')
for loop in r.data.loops:
 i=loop.vertex_index*2;uv.data[loop.index].uv=road['uv'][i:i+2]
station=r.data.attributes.new('atlas_station','FLOAT','POINT')
station.data.foreach_set('value',[d for s in payload['rowStation'] for d in [s,s]])
def line(name,col,points,loop=False,thickness=.16,mat=None):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=thickness
 sp=c.splines.new('POLY');sp.points.add(len(points)-1)
 for p,v in zip(sp.points,points):p.co=(*axis(v),1)
 sp.use_cyclic_u=loop
 obj=bpy.data.objects.new(name,c);col.objects.link(obj)
 if mat:c.materials.append(mat)
 return obj
vtx=[(x,y,z) for z in [-.5,.5] for y in [-.5,.5] for x in [-.5,.5]]
box=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
def boxes(key,col,m):
 vs,fs=[],[]
 for M in payload['matrices'][key]:
  offset=len(vs)
  for a,b,c in vtx:
   vs.append([M[j]*a+M[4+j]*b+M[8+j]*c+M[12+j] for j in range(3)])
  fs.extend(tuple(offset+i for i in face) for face in box)
 result=mesh(key,col,vs,fs,m)
 result['TRS_count']=len(payload['matrices'][key])
 return result
for k in ['curbs','edgeLines','laneLines','railLights']:boxes(k,marks,curb if k=='curbs' else paint)
guide=boxes('shortcutDeck',flight,sky);guide['nonphysical']=True
line('5.000 km timing line',route,payload['finish'],mat=paint)
for p in payload['runout']:
 o=bpy.data.objects.new(f"World continuation {p['s']:.0f} m",None); route.objects.link(o);o.location=axis(p['p']);o.empty_display_size=4
air=line('Flight corridor centre at 6m · not a roadway',flight,payload['flight']['centre'],mat=sky)
for gate in payload['flight']['gates']:
 p=gate['points'];line(f"Air corridor gate {gate['s']} m",flight,[p[i] for i in [0,1,3,2]],True,mat=sky)
for entry in payload['boats']:
 b=entry['boat'];name=f"{entry['slot']}/{entry['index']} {b['piece']}"
 o=line(name,water,entry['p64'],True,.27,sea)
 o['plan_seconds_per_lap']=b['period'];o['canonical_master']='../coast-boats/coast-boats.blend'
 o['master_node']=b['piece'];o['phase_rad']=b['phase'];o['scale']=b['scale']
 pose=entry['start'];p=bpy.data.objects.new(name+' · t=0',None);water.objects.link(p)
 p.location=axis([pose['x'],pose['y'],pose['z']]);p.empty_display_size=3
 for k in ['yaw','roll','pitch']:p[k+'_rad']=pose[k]
for name in ['coast-scenery','coast-boats','coast-greenery']:
 path=out.parent.parent/name/(name+'.blend')
 if not path.is_file():raise FileNotFoundError(path)
 with bpy.data.libraries.load(str(path),link=True,relative=False) as (src,dst):
  dst.objects=list(src.objects)
 group=bpy.data.collections.new(name);library.children.link(group)
 for obj in dst.objects:
  if obj:group.objects.link(obj)
for linked in bpy.data.libraries:
 linked.filepath='//'+os.path.relpath(linked.filepath,out.parent).replace(os.sep,'/')
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_distance=3600
  area.spaces.active.region_3d.view_location=(0,2400,0)
  area.spaces.active.region_3d.view_rotation=(1,0,0,0)
  area.spaces.active.region_3d.view_perspective='ORTHO'
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True,relative_remap=False)
