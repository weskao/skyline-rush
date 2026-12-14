"""Dune Tempest, Monsoon Ruins, and Skyfall Archipelago | editable roadside kits.

Run at repository root with Blender 4.3+:
  blender -b -t 2 --python assets-src/track-atlas-dune-tempest/build.py -- dune-tempest
Pass monsoon-ruins or skyfall-archipelago for the other two kits.
"""
from math import cos, sin, pi, hypot
from pathlib import Path
import random
import sys
import bpy
from mathutils import Vector

KIT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "dune-tempest"
ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'assets-src' / ('track-atlas-' + KIT)
DST = ROOT / 'public/models' / ('track-atlas-' + KIT)
P = []
RNG = random.Random(827)
MOSS = ('4a5d31', '687442', '84934a', '526138')
STONE = ('535851', '666b60', '7a7a63', '464c47')
ROCK = ('a65735', 'bd7649', 'd19258', '81462e', '905238', 'e3a36a')
TUFA = ('4f5558', '68716f', '8b8d78', '949a84', '54594f')

def rgb(hexcolor):
    return tuple(int(hexcolor[i:i+2], 16) / 255 for i in (0, 2, 4)) + (1,)

def part(name, points, polygons, colors):
    if isinstance(colors, str):
        colors = [colors] * len(polygons)
    P.append((name, points, polygons, colors))

def octagon(w, d, b):
    x, y = w/2, d/2
    return [(-x+b,-y),(x-b,-y),(x,-y+b),(x,y-b),(x-b,y),(-x+b,y),(-x,y-b),(-x,-y+b)]

def shell(name, rings, tint):
    """CCW horizontal rings; tint gets (height band, lateral facet), with -1 for cap."""
    n = len(rings[0])
    face, col = [list(reversed(range(n)))], [tint(0,-1)]
    for i in range(len(rings)-1):
        for j in range(n):
            a=i*n+j; b=i*n+(j+1)%n
            face.append((a,b,b+n,a+n));col.append(tint(i,j))
    face.append(tuple(range((len(rings)-1)*n,len(rings)*n)));col.append(tint(len(rings)-1,-1))
    part(name,[v for ring in rings for v in ring],face,col)

def box(name, x,y,z, w,d,h,color, b=.07, angle=0):
    b=min(b,w/6,d/6,h/5); z0=z
    rings=[]
    # At driving distance thin details don't need bevel loops. Main structural
    # pieces have clipped corners and a tapered top instead of blanket bevels.
    outlined=min(w,d,h) >= .47
    for level,trim in [(0,0),(h,b*.42 if outlined else 0)]:
        hw,hd=(w-2*trim)/2,(d-2*trim)/2
        contour=octagon(2*hw,2*hd,b*.8) if outlined else [(-hw,-hd),(hw,-hd),(hw,hd),(-hw,hd)]
        ring=[]
        for a,c in contour:
            ring.append((x+a*cos(angle)-c*sin(angle),y+a*sin(angle)+c*cos(angle),z0+level))
        rings.append(ring)
    shell(name,rings,lambda _,__:color)

def pole(name,a,b,r,color,n=7):
    a,b=Vector(a),Vector(b)
    up=(b-a).normalized()
    axis=Vector((1,0,0)) if abs(up.x)<.8 else Vector((0,1,0))
    u=axis.cross(up).normalized()
    v=up.cross(u)
    rings=[[tuple(p+r*(cos(k*2*pi/n)*u+sin(k*2*pi/n)*v)) for k in range(n)] for p in (a,b)]
    shell(name,rings,lambda _,__:color)

def rock(name,x,y,w,d,h,colors=ROCK,lean=(0,0),z=0,tip=.3):
    start=RNG.uniform(0,.25)
    irregular=[RNG.uniform(.83,1.13) for _ in range(8)]
    if h < .48:
        n=5; levels=[0,.40,1]; scales=[.82,1,tip]
    else:
        n=8; levels=[0,.15,.36,.58,.79,1]; scales=[.90,1,.92,.81,.68,tip]
    rings=[]
    for i,(f,scale) in enumerate(zip(levels,scales)):
        ring=[]
        for k in range(n):
            ang=start+k*2*pi/n
            t=irregular[k]*scale*RNG.uniform(.96,1.04)
            ring.append((x+lean[0]*f+w/2*t*cos(ang),y+lean[1]*f+d/2*t*sin(ang),z+h*(f+(RNG.uniform(-.03,.025) if 0<i<len(levels)-1 else 0))))
        rings.append(ring)
    shell(name,rings,lambda i,k:colors[(i+(k//3 if k>=0 else 0))%len(colors)])

def scattered(name,count,area,colors, yoff=0, xmin=-1):
    for i in range(count):
        x=RNG.uniform(-area[0],area[0]); y=yoff+RNG.uniform(-area[1],area[1])
        if xmin>=0 and abs(x)<xmin: continue
        w=RNG.uniform(.19,.72)
        rock(name,x,y,w,w*.76,RNG.uniform(.08,.37),colors,tip=.50)

def marker(name,x,y, z=0, amber=True, height=1.35):
    body='4f4740' if amber else '334853'
    lamp='f7ae37' if amber else '7fdef2'
    box(name+' shoe',x,y,z,.59,.52,.16,body)
    box(name+' stem',x,y,z+.13,.25,.24,height,body,b=.04)
    box(name+' lens',x,y-.125,z+.43,.13,.054,height*.57,lamp,b=.018)
    box(name+' top',x,y,z+.11+height,.28,.26,.08,'cbc9af',b=.021)

def chevron(x,y,z,c,s=1):
    points=[(x+a*s,y,z+b) for a,b in [(-.40,0),(-.08,0),(.28,.29),(-.08,.58),(-.4,.58),(-.04,.29)]]
    part('Baked-chevron marking',points,[list(range(6)) if s>0 else list(reversed(range(6)))],c)

def barrier(x,y,w,z=0,angle=0):
    for label,d,h,c in [('shoe',.96,.22,'5c5247'),('base',.79,.39,'867266'),('canted face',.55,.92,'968577'),('crown',.51,.14,'a99a8a')]:
        box('Concrete '+label,x,y,z,w,d,h,c,b=.045,angle=angle)
    if angle==0:
        box('Warning backing',x,y-.29,z+.26,w*.865,.026,.61,'473f36',b=.01)
        for i in range(3):
            chevron(x+(i-1)*.77,y-.307,z+.28,'db9a36')

def sand_ripple(x,y,z,w,d,height,angle=0):
    rings=[]
    for frac, scale, drift in [(0,1,0),(.15,.9,0),(.63,.61,-.1),(1,.22,.07)]:
        rings.append([(x+(a+drift)*cos(angle)-b*sin(angle),y+(a+drift)*sin(angle)+b*cos(angle),z+frac*height)
           for a,b in octagon(w*scale,d*scale,min(.24,w*.12,d*.15)*scale)])
    shell('Wind-rippled sand ridge',rings,lambda i,k:('b87d47','c99458','d6ab69','d9ad71')[(i+(k%2 if k>=0 else 0))%4])

def dune(i):
    if i==0:
        for x in (-4.2,0,4.2):
            barrier(x,.1,3.86)
            marker('Windbreak amber post',x-1.72,-.62,height=1.4)
        for x,y,w,d,h in [(-3.5,1.3,3.4,1.8,3.8),(-.2,1.6,2.7,1.4,2.5),(4.05,1.25,3.4,1.7,2.9)]:
            rock('Ochre fractured outcrop',x,y,w,d,h,lean=(w*.22,.13))
        for x in (-4.1,-.08,4.3):
            sand_ripple(x,1.3,0,3.4,2.0,.21)
        scattered('Sandstone foot scree',30,(5.6,1.0),ROCK,yoff=1.34)
    elif i==1:
        for x,y,w,d,h,lean in [(-4.3,.75,3.4,2.0,5.4,(1.35,.65)),(-1.1,1.3,3,2.7,10.2,(1.82,.6)),(2.0,1.1,3.6,2.5,8.3,(1.34,.3)),(5.0,1.4,2.1,1.7,4.9,(1.19,.3))]:
            rock('Stratified tilted razorback',x,y,w,d,h,ROCK,lean,tip=.13)
        for x in (-4.4,0,4.4):
            box('Dressed roadside footing',x,-.96,0,4.25,.75,.38,'887365')
        marker('Canyon departure lens',-5.9,-1.17)
        marker('Canyon departure lens',5.7,-1.17)
        scattered('Red fin alluvial debris',36,(6.2,1.57),ROCK,yoff=.45)
    elif i==2:
        for n in range(6):
            sand_ripple((n%2)*.4-.18,.5+n*.66,0,11.8-n*.58,1.76,.5+n*.12,angle=.063*n)
        for x in (-5.3,-2.6,0,2.6,5.3):
            box('Crest gravel verge block',x,-.67,0,2.44,.62,.24,'a08e75')
        for x in (-5,-1.48,2.0,5.5):
            marker('Crest amber guide',x,-.86,height=1.02)
        scattered('Crest caliche fragments',26,(5.2,1.23),ROCK,yoff=.64)
    else:
        for x,y,w,d,h in [(-4.7,1.2,3.8,2.05,2.4),(-1.2,1.4,4.1,2.4,3.28),(2.2,1.7,3.5,2.5,2.9),(4.85,1.5,3.2,2,2.25)]:
            rock('Basin layered mesa fragment',x,y,w,d,h,ROCK,(.28,.08),tip=.73)
        for n,x in enumerate((-4.4,0,4.4)):
            barrier(x,-.53+abs(n-1)*.14,4.04)
            marker('Basin edge lantern',x+1.69,-1.12+abs(n-1)*.14,height=1.14)
        scattered('Leeward rock chips',29,(6.1,1.37),ROCK,yoff=1.48)

def masonry(x,y,w,length,layers,z=0,angle=0,relief=False):
    # Irregular block colors plus offset joints; exposed masonry is modeled, not painted onto a slab.
    for level in range(layers):
        count=max(1,round(length/w)); column=length/count
        for j in range(count):
            dx=(j+.5-count*.5)*column
            wobble=RNG.uniform(-.045,.045)
            dy=RNG.uniform(-.045,.045)
            px=x+(dx+wobble)*cos(angle)-dy*sin(angle); py=y+(dx+wobble)*sin(angle)+dy*cos(angle)
            z0=z+.64*level+RNG.uniform(-.022,.019)
            box('Dressed basalt masonry',px,py,z0,column-.045,1.05+RNG.uniform(-.07,.09),.62,RNG.choice(STONE),b=.105,angle=angle)
            if (j+level)%3!=1:
                box('Moss in upper seam',px+RNG.uniform(-.26,.24),py-.09,z0+.59,column*.51,.61,.039,RNG.choice(MOSS),b=.012,angle=angle)
            if relief and level>1 and j%2==0:
                square_relief(px,py-.565,z0+.15,min(.8,column*.57))

def square_relief(x,y,z,s):
    c='8c8d72'
    for axis in (-1,1):
        box('Carved-border jamb',x+axis*s*.39,y,z,.079,.10,.41,c,b=.01)
        box('Carved-border horizontal',x,y,z+(.384 if axis>0 else 0),s*.86,.10,.067,c,b=.01)
    for k in range(3):
        box('Stepped maze relief',x+(k-1)*s*.16,y-.028,z+.085+k*.077,s*.22,.06,.058,'89886a',b=.01)
    box('Maze relief inner tooth',x-s*.05,y-.055,z+.077,s*.12,.07,.19,'a2a081',b=.012)

def fern(x,y,z,s=1):
    for k in range(7):
        angle=2*pi*k/7+RNG.uniform(-.2,.2)
        dx,dy=cos(angle),sin(angle)
        length=s*RNG.uniform(.56,1.09)
        points=[(x,y,z),(x+dx*length*.42-dy*.14*s,y+dy*length*.42+dx*.14*s,z+.56*s),
            (x+dx*length*.98,y+dy*length*.98,z+.50*s),(x+dx*length*.42+dy*.14*s,y+dy*length*.42-dx*.14*s,z+.56*s),
            (x+dx*.47*length,y+dy*.47*length,z+.62*s)]
        part('Angular fern spear',points,[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(3,2,1,0)],
            [MOSS[k%4], '5b7341','6d8548','577742','354b32'])

def ridge_drain(x,y,w=3.5):
    box('Channel outer curb',x,y-.54,0,w,.29,.31,'6c6d61')
    box('Channel inner curb',x,y+.44,0,w,.34,.38,'575e54')
    box('Drain invert',x,y,0,w,.76,.10,'353c3d')
    for n in range(7):
        box('Drain lattice', x+(n-3)*w/8,y,.12,.10,.75,.10,'4a524c',b=.025)

def monsoon(i):
    if i==0:
        masonry(0,.9,1.9,10.8,4,relief=True)
        for x in (-4.8,4.8):
            masonry(x,.55,1.37,1.37,5)
            box('Overgrown capstone',x,.55,3.16,1.74,1.46,.34,'858476')
        for x in (-3.72,0,3.72):
            ridge_drain(x,-1.17)
        for x,y,s in [(-5.8,1.3,1.08),(5.55,.96,1.44),(-2.4,1.86,.8),(1.78,1.72,.7),(3.1,1.82,1)]:
            fern(x,y,0,s)
        scattered('Wet leaf litter',28,(5.6,.35),MOSS,yoff=-.57)
    elif i==1:
        for j in range(6):
            box('Rain-smoothed ceremonial stair',-.5,-1.38+j*.57,j*.36,5.2-j*.12,.86,.41,STONE[j%4],b=.11)
        masonry(-3.85,1.37,1.64,2.5,5,relief=True)
        masonry(2.8,1.5,1.4,2.7,6,relief=True)
        masonry(-.5,2.16,1.9,5.16,1,z=3.69)
        box('Sanctuary lintel',-.53,1.45,4.02,6.46,1.34,.53,'817d67',b=.18)
        for x in [-3.2,-1.92,-.65,.75,1.9]:
            square_relief(x,.72,4.08,.94)
        rock('Fallen lintel stone',4.0,-.58,2.7,1.3,1.04,STONE,(.44,.2),tip=.76)
        for x,y,s in [(-4.6,.14,1.1),(3.7,-.43,.82),(1.63,2.51,1.14)]:
            fern(x,y,0,s)
        scattered('Sanctuary silty moss',28,(4.8,.73),MOSS,yoff=-.36)
    elif i==2:
        for x,y,w,d,h in [(-4.4,1.26,3.65,2.12,3.8),(-1.4,1.3,3.3,2.55,2.9),(1.6,1.38,3.3,2.22,3.65),(4.25,1.41,3.4,2.45,3.21)]:
            rock('Wet gorge split-rock shelf',x,y,w,d,h,STONE,(.26,-.2),tip=.63)
            box('Moss fringe on ledge',x,y-.31,h*.71,w*.61,d*.55,.17,RNG.choice(MOSS))
        for x in (-4.6,-2.3,0,2.3,4.6):
            masonry(x,-.22,1,1.84,2)
        for x in (-3.76,0,3.76):
            ridge_drain(x,-1.27,3.53)
        for x,y in [(-5.46,.88),(-2.22,2.2),(2.71,.5),(5.5,.88)]:
            fern(x,y,0,.89)
    else:
        for j,(x,y) in enumerate([(-3.8,.45),(0,.05),(3.8,.45)]):
            masonry(x,y,1.35,3.64,2+(j==1),angle=(j-1)*.12)
            ridge_drain(x,y-1.05,3.3)
        for x,y,s in [(-4.75,1.22,1.55),(-2.44,.88,1.22),(-.67,1.36,1.18),(1.04,1.15,1.3),(3.61,1.24,1.56),(5.06,1.38,1.1)]:
            fern(x,y,0,s)
        scattered('Mossy ridge cut',36,(5.15,1.24),STONE,yoff=1.31)

def aerial_rail(x,y,z,length, lights=True):
    for j in (-1,0,1):
        dx=j*length*.41
        box('Rail anchor shoe',x+dx,y,z,.48,.81,.15,'7c7f7a')
        box('Dovetail rail stanchion',x+dx,y,z+.11,.22,.32,.89,'9b9d92',b=.033)
        if lights:
            box('Ice-blue embedded guide',x+dx,y-.182,z+.35,.15,.071,.26,'8bd8e8',b=.012)
    box('Brushed double T-section upper rail',x,y,z+.93,length,.32,.18,'b4b9b1',b=.042)
    box('Charcoal lower rail',x,y,z+.49,length,.20,.12,'52656b',b=.034)

def tufa_ledge(x,y,w,d,h):
    rock('Limestone tephra cliff',x,y,w,d,h,TUFA,(.14,.15),tip=.77)
    cap=min(.40,h*.19)
    box('Wind-worn turf seam',x+.05,y,h-cap*.36,w*.68,d*.60,cap,'808e54',b=.12)
    for q in range(4):
        xx=x+(q-1.5)*w*.17
        pole('Hanging cliff vine',(xx,y-d*.235,h),(xx+RNG.uniform(-.22,.20),y-d*.37,h*.53),.066,'547047',n=5)
        box('Groundcover at cliff edge',xx,y-.07,h-.04,.54,.51,.16,RNG.choice(MOSS),b=.052)

def skyfall(i):
    if i==0:
        for x,z in [(-4.13,2.1),(0,2.58),(4.08,2.28)]:
            tufa_ledge(x,.74,4.65,2.66,z)
        for x in (-4.42,0,4.42):
            box('Road edge gutter-abutment module',x,-.65,0,4.23,1.04,.43,'9b9e92',b=.1)
            aerial_rail(x,-.59,.40,4.15)
        for x,y,z,s in [(-5.2,.89,2.12,.75),(0,1,2.65,.77),(5.05,1.0,2.31,.92)]:
            fern(x,y,z,s)
    elif i==1:
        for x in (-3.38,3.38):
            box('Cable stay tower foot',x,.75,0,2.4,2.14,.53,'7b817c',b=.15)
            box('Tower pillar lower',x,.75,.41,1.15,1.16,5.7,'aea99a',b=.13)
            box('Tower pillar upper',x,.75,5.86,.97,.97,3.2,'b9b5a4',b=.10)
            box('Pylon collar',x,.75,5.46,1.36,1.38,.40,'6b7976',b=.08)
            box('Pylon saddle',x,.75,8.84,1.37,1.47,.29,'818c87',b=.075)
        box('Cross stay beam',0,.75,7.1,7.05,.55,.63,'aaa898',b=.08)
        for sign in (-1,1):
            for n in range(3):
                ax=sign*(4.18+n*.53); az=.41
                y=-2.2+n*.69
                box('Anchor clevis block',ax,y,.05,.48,.45,.43,'667b7d')
                pole('Gusseted stay cable',(sign*3.3,.45,8.64-n*.71),(ax,y,az),.045,'37454c')
        for x in (-3.54,0,3.54):
            box('Abutment cap',x,-1.21,0,3.45,.98,.39,'adb5a6')
            aerial_rail(x,-1.26,.36,3.35)
    elif i==2:
        for x,y in [(-4.28,.58),(0,1.0),(4.25,.61)]:
            tufa_ledge(x,y,4.1,2.4,1.37)
        for x in [-4.4,-.13,4.19]:
            box('Short landing island edge only',x,-.51,0,3.95,1.37,.45,'a9b3b0',b=.10)
            box('Charcoal inset edge extrusion',x,-.98,.32,3.48,.29,.31,'465961',b=.049)
            box('Cyan air-gap edge marker',x,-1.133,.45,2.48,.09,.12,'7dd8ed',b=.025)
        for x in (-5.45,5.44):
            marker('Landing visual beacon',x,-.51,.43,amber=False,height=3.05)
        scattered('Landing island geodes',24,(5.1,.9),TUFA,yoff=1.1)
    else:
        for x,y,w,d,h in [(-4.4,.92,4.4,2.8,3.3),(-1.17,1.31,3.72,2.82,5.5),(1.9,1.53,3.93,2.64,4.62),(4.78,1.05,3.13,2.61,2.85)]:
            tufa_ledge(x,y,w,d,h)
        for x,y,z,w in [(-1.75,.30,3.4,3.12),(-.35,.79,2.40,3.9),(1.26,.28,1.47,3.2)]:
            box('Skim spillway rock lip',x,y,z,w,.94,.20,'9c9c8c',b=.06)
            box('Wet runnel inset',x,y-.12,z+.185,w*.76,.47,.043,'6b9499',b=.022)
        for x in (-4.32,0,4.32):
            box('Switchback drain housing',x,-.86,0,4.10,1.05,.39,'9c9e90')
            for n in range(7):
                box('Inset drain bars',x+(n-3)*.47,-1.24,.28,.15,.26,.13,'3b4d4f',b=.025)
            aerial_rail(x,-.69,.36,4.00)
        for x,y,z,s in [(-4.3,1,3.3,.84),(-1.12,1.62,5.51,.84),(1.93,1.74,4.67,.78),(4.8,1,2.87,.72)]:
            fern(x,y,z,s)

def material(roughness):
    mat=bpy.data.materials.new(KIT+' | baked palette / rough'+str(roughness))
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=roughness
    colors=nodes.new('ShaderNodeVertexColor')
    colors.layer_name='AtlasColor'
    mat.node_tree.links.new(colors.outputs['Color'],shader.inputs['Base Color'])
    return mat

def obj(name, components, mat):
    pts=[]; polys=[]; swatches=[]
    for _, vs, fs, cs in components:
        offset=len(pts)
        pts.extend(vs)
        polys.extend(tuple(q+offset for q in face) for face in fs)
        swatches.extend(cs)
    mesh=bpy.data.meshes.new(name+' | faceted mesh')
    mesh.from_pydata(pts,[],polys)
    mesh.update()
    layers=mesh.color_attributes.new(name='AtlasColor',type='BYTE_COLOR',domain='CORNER')
    for face, c in zip(mesh.polygons,swatches):
        shade=rgb(c)
        for k in face.loop_indices:
            layers.data[k].color_srgb=shade
    block=bpy.data.objects.new(name,mesh)
    block.data.materials.append(mat)
    return block

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    builder, roughness={
        "dune-tempest":(dune,.89),
        "monsoon-ruins":(monsoon,.66),
        "skyfall-archipelago":(skyfall,.74),
    }[KIT]
    mat=material(roughness)
    root=bpy.context.scene.collection
    station_components=[]
    for i in range(4):
        P.clear()
        builder(i)
        points=[p for _, pts, _, _ in P for p in pts]
        minima=[min(p[a] for p in points) for a in range(3)]
        maxima=[max(p[a] for p in points) for a in range(3)]
        center=((minima[0]+maxima[0])/2,(minima[1]+maxima[1])/2,minima[2])
        normalized=[(name,[(x-center[0],y-center[1],z-center[2]) for x,y,z in pts],faces,colors) for name,pts,faces,colors in P]
        station_components.append(normalized)
        editable=bpy.data.collections.new(f'{i+1:02d} | station_{i} | editable component parts')
        root.children.link(editable)
        for name, pts, fs, cs in normalized:
            block=obj(name,[(name,pts,fs,cs)],mat)
            block.location.x=(i%2)*20
            block.location.y=(i//2)*24
            editable.objects.link(block)
    for workspace in bpy.data.workspaces:
        for screen in workspace.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    space=area.spaces.active
                    space.shading.type='MATERIAL'
                    space.region_3d.view_location=(10,12,2)
                    space.region_3d.view_distance=36
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SRC/('track-atlas-'+KIT+'.blend')),compress=True)
    for block in list(bpy.data.objects):
        bpy.data.objects.remove(block,do_unlink=True)
    for i, components in enumerate(station_components):
        block=obj(f'station_{i}',components,mat)
        root.objects.link(block)
        block.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(DST/('track-atlas-'+KIT+'.glb')),
        export_format='GLB',use_selection=True,export_animations=False,export_normals=True,
        export_texcoords=False,export_tangents=False,export_vertex_color='MATERIAL')

if __name__ == '__main__':
    build()
