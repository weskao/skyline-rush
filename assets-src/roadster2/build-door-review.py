"""Make an editable two-door Blender review from the preserved Roadster review master.

blender -b assets-src/roadster2/roadster2-photo-review.blend --python-exit-code 7 \
  -P assets-src/roadster2/build-door-review.py -- /tmp/roadster2-door-review.blend
The geometric aperture and kinematic parameters are the same game-side photo fit.
"""
from pathlib import Path
import json
import sys
import bpy
from mathutils import Vector, Quaternion

HERE=Path(__file__).resolve().parent
FIT=json.loads((HERE/'door-fit.json').read_text())
destination=sys.argv[sys.argv.index('--')+1]
scene=bpy.context.scene
assembly=bpy.data.collections.new('ROADSTER DIHEDRAL DOORS')
scene.collection.children.link(assembly)
origin=FIT['pivot']

def in_car(point):
    return Vector((point.x, point.z, -point.y))

def to_blender(pt):
    return Vector((pt[0],-pt[2],pt[1]))

def planes(sign):
    return [
        lambda p: sign*p.x-FIT['innerX'],
        lambda p: p.y-FIT['sillY'],
        lambda p: p.z-FIT['frontZ']-FIT['frontSlope']*(p.y-FIT['sillY']),
        lambda p: FIT['rearZ']-p.z-FIT['rearSlope']*(p.y-FIT['sillY']),
    ]

def bisect(poly, plane):
    keep, rest=[],[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        da,db=plane(a),plane(b)
        (keep if da>=0 else rest).append(a)
        if (da>=0)!=(db>=0):
            v=a.lerp(b,da/(da-db))
            keep.append(v)
            rest.append(v)
    return keep,rest

def split(poly, sign):
    keep, remainder=poly,[]
    for plane in planes(sign):
        keep, rest=bisect(keep,plane)
        if len(rest)>=3:
            remainder.append(rest)
        if len(keep)<3:
            return [],remainder
    return [keep],remainder

def object_for(name,polys,material,pivot=None):
    vertices,faces=[],[]
    offset=Vector((0,0,0)) if pivot is None else pivot.location
    for poly in polys:
        face=list(range(len(vertices),len(vertices)+len(poly)))
        faces.append(face)
        vertices.extend(to_blender(pt)-offset for pt in poly)
    geometry=bpy.data.meshes.new(name)
    geometry.from_pydata(vertices,[],faces)
    geometry.update()
    ob=bpy.data.objects.new(name,geometry)
    assembly.objects.link(ob)
    ob.parent=pivot
    if material:
        geometry.materials.append(material)
    return ob

def swatch(name, rgb):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*rgb,1)
    return mat

dark=swatch("Door shut-line graphite",(.034,.041,.047))
trim=swatch("Door jamb satin",(.063,.069,.076))
seats=swatch("Door review seat trim",(.035,.046,.06))

def seam_lines(body):
    out=[]
    matrix=body.matrix_world.copy()
    inv=matrix.inverted()
    for side in [-1,1]:
        lo,hi=.412,.856
        front=lambda y: FIT['frontZ']+FIT['frontSlope']*(y-FIT['sillY'])
        rear=lambda y: FIT['rearZ']-FIT['rearSlope']*(y-FIT['sillY'])
        outline=[(lo,front(lo)),(hi,front(hi)),(hi,rear(hi)),(lo,rear(lo)),(lo,front(lo))]
        for label,path,width in [('Door outline',outline,.0022),('Satin sill relief',[(.386,-.79),(.389,0),(.411,.88)],.0028)]:
            samples=[]
            for a,b in zip(path,path[1:]):
                for j in range(17):
                    t=j/17
                    y,z=(a[k]*(1-t)+b[k]*t for k in (0,1))
                    point=inv @ to_blender((side*4,y,z))
                    direction=inv.to_3x3() @ Vector((-side,0,0))
                    hit,pos,_,_=body.ray_cast(point,direction)
                    if hit:
                        local=matrix @ pos
                        local.x+=side*.0014
                        samples.append(local)
            if len(samples)<2:continue
            curve=bpy.data.curves.new(label,'CURVE');curve.dimensions='3D';curve.bevel_depth=width
            curve.resolution_u=1;curve.bevel_resolution=1
            spline=curve.splines.new('POLY');spline.points.add(len(samples)-1)
            for knot,v in zip(spline.points,samples): knot.co=(*v,1)
            ob=bpy.data.objects.new(label+(' left' if side<0 else ' right'),curve)
            assembly.objects.link(ob);curve.materials.append(dark);out.append(ob)
    return out

def cabin_block(label, size, pos, material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=to_blender(pos))
    ob=bpy.context.object;ob.name=label
    ob.dimensions=(size[0],size[2],size[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ob.data.materials.append(material)
    for original in list(ob.users_collection):
        original.objects.unlink(ob)
    assembly.objects.link(ob)
    return ob

for side in [-1,1]:
    cabin_block('Roof opening sill',(.28,.095,1.76),(side*.935,.366,.018),trim)
    cabin_block('Door review seat cushion',(.46,.13,.51),(side*.43,.49,.24),seats)
    cabin_block('Door review seat back',(.435,.48,.13),(side*.43,.72,.48),seats).rotation_euler.x=.19
    cabin_block('Door review headrest',(.23,.2,.14),(side*.43,.99,.53),seats)
cabin_block('Door review floor',(1.66,.09,1.8),(0,.35,.06),dark)
cabin_block('Door review inner bulkhead',(1.66,.53,.10),(0,.62,.83),dark)
cabin_block('Door review dashboard',(1.54,.16,.28),(0,.83,-.62),seats)

lines=seam_lines(bpy.data.objects['body'])
for line in lines:
    for frame,hide in [(1,False),(6,True),(72,True),(74,False)]:
        line.hide_render=hide;line.hide_viewport=hide
        line.keyframe_insert('hide_render',frame=frame)
        line.keyframe_insert('hide_viewport',frame=frame)

pivots={}
for sign,side in [(-1,'left'),(1,'right')]:
    p=bpy.data.objects.new('Roadster '+side+' dihedral hinge',None)
    assembly.objects.link(p)
    p.empty_display_type='ARROWS'
    p.empty_display_size=.15
    p.location=to_blender((sign*origin[0],origin[1],origin[2]))
    p.rotation_mode='QUATERNION'
    pivots[sign]=p

for name in ['body','glass_canopy','rocker_l','rocker_r']:
    source=bpy.data.objects.get(name)
    if source is None: continue
    source.data.calc_loop_triangles()
    shell,left,right=[],[],[]
    for t in source.data.loop_triangles:
        triangle=[in_car(source.matrix_world @ source.data.vertices[i].co) for i in t.vertices]
        left_part, outside=split(triangle,-1)
        left.extend(left_part)
        for poly in outside:
            right_part, final=split(poly,1)
            right.extend(right_part)
            shell.extend(final)
    mat=source.data.materials[0] if len(source.data.materials) else None
    bpy.data.objects.remove(source,do_unlink=True)
    object_for(name,shell,mat)
    if left: object_for(name+' left leaf',left,mat,pivots[-1])
    if right: object_for(name+' right leaf',right,mat,pivots[1])

def ease(n,a,b):
    t=max(0,min(1,(n-a)/(b-a)))
    return t*t*(3-2*t)

def pose(f, amount):
    release=ease(amount,0,.34)
    lift=ease(amount,.12,1)
    pitch,yaw,roll=FIT['euler']
    dx,dy=FIT['release']
    for sign,pivot in pivots.items():
        pivot.location=to_blender((sign*(origin[0]+dx*release),origin[1]+dy*release,origin[2]))
        pivot.rotation_quaternion=Quaternion((0,0,1),sign*yaw*release) @ Quaternion((1,0,0),pitch*lift) @ Quaternion((0,-1,0),sign*roll*lift)
        pivot.keyframe_insert('location',frame=f)
        pivot.keyframe_insert('rotation_quaternion',frame=f)

for frame in range(1,77):
    pose(frame,max(0,min(1,(frame-5)/25,(74-frame)/20)))
scene.frame_start,scene.frame_end=1,76
scene.render.fps=30
scene.frame_set(39)
assert len(pivots[-1].children)>=2 and len(pivots[1].children)>=2
assert abs(pivots[1].rotation_quaternion.x)>.25
bpy.ops.wm.save_as_mainfile(filepath=destination)
print('ROADSTER_DOOR_REVIEW_OK: mirrors, separate painted and glazed leaves; 1–76 frames')
