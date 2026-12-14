"""Skyline Rush Cyan Widebody GT — original reference-driven Blender model.
Game axes are X right, Y up, +Z rear; Blender maps them to X, -Z, Y.
Run: blender -b --factory-startup --python build.py -- OUTPUT_DIRECTORY
Garage doors: the game cuts each leaf from `body`, `glass_canopy` and the carbon/accent batches with the planes in
door-fit.json (src/roadster-doors.ts); `door_handle_l/r` carry each side's shut lines (front, rear, sill, ray-cast onto
the paint) and a flush pull, all inside the leaf. The shared kit builds the hinges and jambs. The B pillar follows the
rear shut plane and the mirrors sit ahead of the front one.
"""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from door_kit import build_conventional_door, front_z

OUT = Path(sys.argv[sys.argv.index("--")+1]) if "--" in sys.argv else Path(__file__).parent
OUT.mkdir(parents=True, exist_ok=True)
ID = "cyan-widebody-gt"
DOOR = json.loads((Path(__file__).parent/"door-fit.json").read_text())
INSET, HALF, LIFT, STEP = .008, .003, .002, .02     # shut line: 8 mm inside the leaf, 6 mm wide, sampled every 2 cm
PULL = (.18, .33, .74, .80)                          # flush pull: z0, z1, y0, y1, inside the rear shut line at that height
TRIM_THICKNESS = .012

def xyz(p): return (p[0], -p[2], p[1])
def rear_z(y): return DOOR["rearZ"]-DOOR["rearSlope"]*(y-DOOR["sillY"])

def skin(tree, side, y, z):
    """The paint flank at game (y, z), seen from outside along x and lifted off it; None where the flank ends."""
    hit=tree.ray_cast(Vector((side*1.6,-z,y)),Vector((-side,0,0)))
    if hit[0] is None or side*hit[0].x<.4 or side*hit[1].x<.2: return None
    p=hit[0]+hit[1].normalized()*LIFT
    return Vector((p.x,p.z,-p.y)), Vector((hit[1].x,hit[1].z,-hit[1].y)).normalized()

def door_trim(tree, side):
    """Game-frame verts and quads: three shut-line ribbons that follow the flank, and a pull patch."""
    sill=DOOR["sillY"]+INSET; lines=[]
    for edge in (lambda y: front_z(DOOR,y)+INSET, lambda y: rear_z(y)-INSET):
        line=[]; y=sill
        while (h:=skin(tree,side,y,edge(y))): line.append(h); y+=STEP
        lines.append(line)
    z0,z1=front_z(DOOR,sill)+INSET,rear_z(sill)-INSET
    lines.append([h for i in range(int((z1-z0)/STEP)+1) if (h:=skin(tree,side,sill,z0+i*STEP))])
    verts,faces=[],[]
    for line in lines:
        for i,(p,n) in enumerate(line):
            a,b=line[max(i-1,0)][0],line[min(i+1,len(line)-1)][0]
            across=n.cross(b-a).normalized()*HALF; verts+=[tuple(p+across),tuple(p-across)]
            if i: k=len(verts); faces.append((k-4,k-3,k-1,k-2))
    a,b,c,d=PULL; grid=[[skin(tree,side,c+(d-c)*r/2,a+(b-a)*q/8) for q in range(9)] for r in range(3)]
    assert all(grid[r][q] for r in range(3) for q in range(9)), "the pull must lie on the paint"
    base=len(verts); verts+=[tuple(h[0]) for row in grid for h in row]
    faces+=[(base+r*9+q,base+r*9+q+1,base+(r+1)*9+q+1,base+(r+1)*9+q) for r in range(2) for q in range(8)]
    return verts,faces

def shut_edge(start, end, cut, gap):
    start_z = start.z - cut(start.y)
    end_z = end.z - cut(end.y)
    return start.lerp(end, (gap - start_z) / (end_z - start_z))

def mat(name, rgba, metal=0, rough=.4, emission=0):
    m=bpy.data.materials.new("cyan_gt_"+name); m.use_nodes=True
    n=m.node_tree.nodes.get("Principled BSDF")
    n.inputs["Base Color"].default_value=(*rgba,1)
    n.inputs["Metallic"].default_value=metal; n.inputs["Roughness"].default_value=rough
    if emission:
        n.inputs["Emission Color"].default_value=(*rgba,1); n.inputs["Emission Strength"].default_value=emission
    if name=="paint":
        n.inputs["Coat Weight"].default_value=.65; n.inputs["Coat Roughness"].default_value=.18
    return m

def build(low=False):
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    paint=mat("paint",(.115,.135,.155),.65,.26)
    carbon=mat("carbon",(.018,.022,.028),.35,.32)
    glass=mat("glass",(.009,.015,.021),.08,.21)
    accent=mat("accent",(.006,.58,.78),.25,.24)
    rim=mat("rim",(.055,.063,.075),.78,.25)
    tire=mat("tire",(.013,.014,.017),0,.76)
    metal=mat("nozzle",(.43,.47,.51),.93,.22)
    dark=mat("throat",(.008,.009,.012),0,.72)
    red=mat("light",(.85,.008,.015),0,.24,3)
    lens=mat("lens",(.15,.008,.012),.22,.2)
    white=mat("lamp",(.68,.85,1),0,.18,2)
    brake=mat("caliper",(.55,.035,.018),.4,.38)
    seg=20 if low else 40
    collection=bpy.context.collection

    def mesh(name, verts, faces, material, parent=None, smooth=False):
        data=bpy.data.meshes.new(name); data.from_pydata([xyz(v) for v in verts],[],faces); data.update()
        ob=bpy.data.objects.new(name,data); collection.objects.link(ob)
        if parent: ob.parent=parent
        if material: data.materials.append(material)
        for p in data.polygons: p.use_smooth=smooth
        return ob

    def pivot(name, pos=(0,0,0), parent=None):
        ob=bpy.data.objects.new(name,None); collection.objects.link(ob); ob.parent=parent; ob.location=xyz(pos); return ob

    def loft(name,rings,material,parent=None,smooth=True,cap=True,closed_ring=True):
        n=len(rings[0]); faces=[]
        for j in range(len(rings)-1):
            for i in range(n if closed_ring else n-1):
                next_i = (i+1) % n
                faces.append((j*n+i,j*n+next_i,(j+1)*n+next_i,(j+1)*n+i))
        if cap: faces.extend([tuple(reversed(range(n))),tuple((len(rings)-1)*n+i for i in range(n))])
        ob=mesh(name,[p for row in rings for p in row],faces,material,parent,smooth)
        # Ensure consistent outward normals for all lofts.
        bpy.context.view_layer.objects.active=ob; ob.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT"); ob.select_set(False)
        return ob

    def box(name,p,d,material,parent=None,bevel=.015,rotation=0):
        x,y,z=p; a,b,c=[v/2 for v in d]
        ob=mesh(name,[(i*a,j*b,k*c) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],material,parent)
        ob.location=xyz(p); ob.rotation_euler.y=rotation
        if bevel:
            mod=ob.modifiers.new("Rounded edges","BEVEL"); mod.width=bevel; mod.segments=1 if low else 3
            mod=ob.modifiers.new("Panel normals","WEIGHTED_NORMAL")
        return ob

    def ring(name,profile,material,parent=None,pos=(0,0,0),axis="z"):
        # Closed cross-section, genuinely open center (no disk across exhaust).
        def point(a,r,t):
            c,s=r*math.cos(t),r*math.sin(t)
            return (a,c,s) if axis=="x" else (c,s,a) if axis=="z" else (c,a,s)
        verts=[point(a,r,2*math.pi*i/seg) for i in range(seg) for a,r in profile]
        n=len(profile); faces=[(i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+(j+1)%n,i*n+(j+1)%n) for i in range(seg) for j in range(n)]
        ob=mesh(name,verts,faces,material,parent,True); ob.location=xyz(pos); return ob

    def disk(name, radius, depth, material, pos, parent=None, axis="z"):
        return ring(name,[(-depth/2,.001),(-depth/2,radius),(depth/2,radius),(depth/2,.001)],material,parent,pos,axis)

    def strip(name,points,material,parent=None,thick=TRIM_THICKNESS):
        # Narrow angular trim surfaces follow the body contour.
        verts=points+[(x,y+thick,z) for x,y,z in points]
        n=len(points)
        return mesh(name,verts,[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],material,parent)

    def sections(rows):
        # Cubic interpolated hull: z, half width, shoulder, top, floor.
        def cat(a,b,c,d,t): return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
        values=[]
        for i in range(len(rows)-1):
            for k in range(3 if low else 6):
                t=k/(3 if low else 6); a,b,c,d=[rows[max(0,min(len(rows)-1,j))] for j in (i-1,i,i+1,i+2)]
                values.append([b[0]+(c[0]-b[0])*t]+[cat(a[j],b[j],c[j],d[j],t) for j in range(1,5)])
        return values+[rows[-1]]

    rows=[(-2.38,.82,.67,.72,.24),(-2.12,1.02,.82,.91,.23),(-1.48,1.21,1.01,1.025,.23),(-.92,1.15,.88,.98,.24),(-.28,1.045,.80,.88,.25),(.6,1.08,.85,.92,.24),(1.40,1.23,1.02,1.04,.23),(1.91,1.18,.93,1.01,.23),(2.29,1.08,.88,.92,.24),(2.37,1.01,.78,.84,.30)]
    rings=[]
    for z,w,s,t,f in sections(rows):
        right=[(0,t,z),(.46*w,t-.012,z),(.78*w,t-.035,z),(.95*w,s,z),(w,s-.075,z),(w*.995,f+.18,z),(.9*w,f+.025,z),(.72*w,f,z),(0,f,z)]
        rings.append(right+ [(-x,y,z) for x,y,z in reversed(right[1:-1])])
    body=loft("body",rings,paint)
    # Four actual wheel openings, cut through the body rather than clipping loft profiles.
    for x in (-1.05,1.05):
        for z in (-1.35,1.42):
            bpy.ops.mesh.primitive_cylinder_add(vertices=32 if low else 64,radius=.465,depth=.85,location=xyz((x,.46,z)),rotation=(0,math.pi/2,0))
            cut=bpy.context.object; mod=body.modifiers.new("Wheel well","BOOLEAN"); mod.object=cut; mod.operation="DIFFERENCE"
            bpy.context.view_layer.objects.active=body; bpy.ops.object.modifier_apply(modifier=mod.name); bpy.data.objects.remove(cut,do_unlink=True)
    body.data.set_sharp_from_angle(angle=math.radians(48))
    tree=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())   # the cut paint, at the origin
    # The rounded coupe greenhouse, contrasting smoked windows and metallic roof.
    cabin_sections=[(-1.02,.72,.91,.99),(-.58,.78,.91,1.48),(-.23,.75,.94,1.60),(.35,.76,.95,1.61),(.76,.75,.93,1.50),(1.28,.70,.95,1.05)]
    cabin_rings=[]
    for z,w,f,t,_ in sections([(z,w,f,t,f) for z,w,f,t in cabin_sections]):
        cabin_rings.append([(-w,f,z),(-.86*w,f+.48*(t-f),z),(-.66*w,t-.045,z),(-.35*w,t,z),(.35*w,t,z),(.66*w,t-.045,z),(.86*w,f+.48*(t-f),z),(w,f,z)])
    # The glass ends at the belt. A pane across the cabin would swing through the fixed rear glass.
    loft("glass_canopy",cabin_rings,glass,closed_ring=False)
    roof_rings=[]
    for z,w,f,t,_ in sections([(z,w,f,t,f) for z,w,f,t in cabin_sections[1:-1]]):
        roof_rings.append([(-.68*w,t-.019,z),(-.36*w,t+.028,z),(.36*w,t+.028,z),(.68*w,t-.019,z),(.64*w,t-.07,z),(-.64*w,t-.07,z)])
    loft("roof",roof_rings,paint)
    # A/B/C frames and pronounced quarter window divisions; glass remains dark.
    for side in (-1,1):
        x=side
        for name, points in [
            ("a",[(x*.73,.94,-1.03),(x*.81,.94,-.94),(x*.58,1.46,-.56),(x*.52,1.49,-.59)]),
            ("b",[(x*.775,.95,rear_z(.95)+.005),(x*.775,.95,rear_z(.95)+.085),(x*.554,1.58,rear_z(1.58)+.085),(x*.554,1.58,rear_z(1.58)+.005)]),
            ("c",[(x*.75,.97,1.24),(x*.68,.97,1.28),(x*.51,1.49,.74),(x*.58,1.49,.75)])]:
            strip("pillar_"+name+str(side),points,paint,thick=.016)
        a,b,c,d,e,f,g,h = [Vector((side*x,y,z)) for x,y,z in [
            (.73,.96,-1.02), (.79,.96,-.6), (.79,.98,.65), (.72,.99,1.20),
            (.70,1.02,1.20), (.77,1.01,.60), (.77,.99,-.59), (.71,.99,-1.02),
        ]]
        front = lambda y: front_z(DOOR, y)
        gap = HALF + DOOR["frontSlope"] * TRIM_THICKNESS
        # Keep both ends clear of the cut after extruding the trim vertically.
        strip("window_belt_fixed_"+str(side),[a,b,shut_edge(b,c,front,-HALF),shut_edge(g,f,front,-HALF),g,h],carbon)
        strip("window_belt_door_"+str(side),[shut_edge(b,c,front,gap),c,d,e,f,shut_edge(g,f,front,gap)],carbon)
        for zc in (-1.35,1.42):
            # One smooth arched widebody lip with a reinforced inner edge.
            verts=[]
            for i in range(seg+1):
                a=-.12+ (math.pi+.24)*i/seg
                for r,xx in ((.465,1.201),(.49,1.224),(.55,1.192)):
                    verts.append((side*xx,.46+r*math.sin(a),zc+r*math.cos(a)))
            faces=[(i*3+j,(i+1)*3+j,(i+1)*3+j+1,i*3+j+1) for i in range(seg) for j in range(2)]
            mesh("bolt_on_arch_"+str(side)+str(zc),verts,faces,paint,smooth=True)
    # Side cooling vents, thin contrasting sills, diagonal graphics and mirrors.
    for s in (-1,1):
        side="l" if s<0 else "r"
        box("skirt_"+side,(s*1.09,.27,.02),(.22,.13,2.75),carbon)
        box("cyan_sill_"+side,(s*1.215,.247,.02),(.025,.025,2.66),accent,bevel=.006)
        a,b,c,d = [Vector((s*x,y,z)) for x,y,z in [(1.065,.49,-.56),(1.04,.63,.22),(1.09,.65,.66),(1.09,.53,.66)]]
        gap = HALF + DOOR["rearSlope"] * TRIM_THICKNESS
        strip("door_flash_"+side,[a,b,shut_edge(b,c,rear_z,-gap),shut_edge(a,d,rear_z,-gap)],accent)
        strip("quarter_flash_"+side,[shut_edge(b,c,rear_z,HALF),c,d,shut_edge(a,d,rear_z,HALF)],accent)
        box("side_intake_"+side,(s*1.10,.61,-.84),(.055,.34,.26),dark)
        box("mirror_"+side,(s*.94,1.16,-.80),(.27,.13,.24),carbon)
        box("mirror_edge_"+side,(s*1.067,1.16,-.80),(.018,.086,.20),accent)
        for i in range(3):
            box("fender_louvre_"+side+str(i),(s*.93,1.008,1.10+i*.115),(.23,.018,.055),dark,bevel=.008)
            box("hood_louvre_"+side+str(i),(s*.88,.951,-1.86+i*.10),(.22,.018,.05),dark,bevel=.008)
        verts,faces=door_trim(tree,s)
        mesh("door_handle_"+side,verts,faces,dark)
        box("front_headlamp_"+side,(s*.72,.75,-2.34),(.41,.085,.06),white,bevel=.025)
        box("front_intake_"+side,(s*.68,.39,-2.35),(.58,.23,.045),dark,bevel=.028)
        box("rear_intake_"+side,(s*.76,.40,2.36),(.77,.32,.065),carbon,bevel=.035)
        box("rear_vertical_accent_"+side,(s*1.09,.50,2.39),(.035,.37,.035),accent,bevel=.006)
        box("rear_accent_"+side,(s*.77,.56,2.405),(.53,.022,.035),accent,bevel=.006)

    box("front_splitter",(0,.20,-2.28),(2.20,.065,.43),carbon)
    box("front_splitter_edge",(0,.177,-2.51),(2.07,.019,.035),accent,bevel=.004)
    box("rear_panel",(0,.78,2.365),(1.99,.27,.085),carbon,bevel=.045)
    box("plate_recess",(0,.57,2.40),(.68,.17,.028),dark,bevel=.018)
    box("diffuser",(0,.23,2.24),(2.29,.105,.50),carbon)
    for i,x in enumerate((-.88,-.48,-.18,.18,.48,.88)):
        mesh("diffuser_fin_"+str(i),[(x+dx,y,z) for dx in (-.018,.018) for y,z in ((.31,1.94),(.32,2.46),(.12,2.46),(.22,2.06))],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],carbon)
        box("diffuser_edge_"+str(i),(x+.018,.22,2.465),(.023,.19,.025),accent,bevel=.003)
    for i,x in enumerate((-.87,-.55,.55,.87),1):
        disk("tail_housing_%02d"%i,.144,.065,dark,(x,.80,2.42))
        disk("tail_lens_%02d"%i,.105,.035,lens,(x,.80,2.46))
        ring("tail_ring_%02d"%i,[(-.015,.111),(-.015,.139),(.017,.139),(.017,.111)],red,pos=(x,.80,2.49))
    for i,x in enumerate((-.91,-.66,.66,.91),1):
        p=pivot("nozzle_rear_%02d"%i,(x,.38,2.48))
        ring("exhaust_tip_%02d"%i,[(-.20,.105),(.015,.105),(.028,.093),(.028,.075),(-.18,.075)],metal,p)
        ring("exhaust_inner_%02d"%i,[(-.18,.074),(-.035,.074),(-.035,.08),(-.18,.08)],dark,p)
        disk("exhaust_depth_%02d"%i,.074,.018,dark,(0,0,-.18),p)
    box("brake_bar",(0,.40,2.48),(.48,.025,.025),red,bevel=.006)
    # Fixed tall GT wing mounted to the existing animated wing pivot.
    wing=pivot("wing",(0,1.08,2.25)); blade=pivot("wing_blade",(0,0,-.2),wing)
    pivot("wing_tip_l",(-.9,0,0),blade); pivot("wing_tip_r",(.9,0,0),blade); pivot("wing_rams",parent=wing)
    offset=pivot("gt_fixed_aero",(0,.48,-.04),wing)
    loft("wing_aerofoil",[[(-1.26,y,z) for y,z in ((0,-.23),(.06,-.07),(.05,.15),(.018,.30),(-.025,.30),(-.035,-.22))],[(1.26,y,z) for y,z in ((0,-.23),(.06,-.07),(.05,.15),(.018,.30),(-.025,.30),(-.035,-.22))]],carbon,offset)
    for s in (-1,1):
        box("wing_pylon_"+str(s),(s*.56,.22,-.16),(.12,.51,.23),carbon,wing,rotation=s*.09)
        box("wing_endplate_"+str(s),(s*1.23,0,.04),(.055,.35,.55),carbon,offset,bevel=.031)
        box("wing_endplate_cyan_"+str(s),(s*1.263,0,.04),(.019,.29,.49),accent,offset,bevel=.023)
        box("wing_endplate_inset_"+str(s),(s*1.275,0,.04),(.013,.25,.44),carbon,offset,bevel=.022)
    for name,x,z in (("fl",-1.05,-1.35),("fr",1.05,-1.35),("rl",-1.05,1.42),("rr",1.05,1.42)):
        s=1 if x>0 else -1
        w=pivot("wheel_"+name,(x,.46,z)); spin=pivot("wheel_"+name+"_spin",parent=w)
        ring(name+"_tire",[(-.145,.29),(-.16,.36),(-.13,.42),(-.08,.44),(.08,.44),(.13,.42),(.16,.36),(.145,.29)],tire,spin,axis="x")
        ring(name+"_rim",[(-.14,.31),(.158,.31),(.16,.285),(-.14,.285)],rim,spin,axis="x")
        ring(name+"_rim_cyan",[(s*.162,.309),(s*.17,.309),(s*.17,.321),(s*.162,.321)],accent,spin,axis="x")
        disk(name+"_disc",.235,.037,metal,(s*.075,0,0),w,"x")
        disk(name+"_hub",.075,.04,rim,(s*.15,0,0),spin,"x")
        for i in range(10 if not low else 5):
            a=i*2*math.pi/(10 if not low else 5)
            b=a+.16; r0=.07; r1=.29; q=.027
            points=[(s*.143,r0*math.cos(a-q*4),r0*math.sin(a-q*4)),(s*.143,r1*math.cos(b-q),r1*math.sin(b-q)),(s*.143,r1*math.cos(b+q),r1*math.sin(b+q)),(s*.143,r0*math.cos(a+q*4),r0*math.sin(a+q*4))]
            mesh(name+"_spoke_"+str(i),points,[(0,1,2,3)],rim,spin)
        box(name+"_caliper",(s*.11,.17,.095),(.075,.15,.105),brake,w,bevel=.012)
    fans=pivot("lift_fans")
    for i,(x,z) in enumerate(((-.79,-1.3),(-.79,1.45),(.79,-1.3),(.79,1.45)),1):
        p=pivot("thruster_%02d"%i,(x,.3,z))
        ring("thruster_rim_%02d"%i,[(-.11,.15),(-.08,.21),(.025,.17),(.025,.13)],carbon,p,axis="y")
        p=pivot("lift_fan_%02d"%i,(x,.19,z),fans)
        disk("lift_rotor_%02d"%i,.13,.02,metal,(0,0,0),p,"y")
    # Batch static sibling meshes by material, preserving contract and lamp node names.
    keep=("body","glass_canopy","roof","tail_ring_","door_handle_")
    groups={}
    for o in list(bpy.context.scene.objects):
        if o.type=="MESH" and not o.name.startswith(keep):
            groups.setdefault((o.parent, o.data.materials[0]),[]).append(o)
    for (parent,material), objects in groups.items():
        if len(objects)<2: continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects: o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.convert(target="MESH")
        bpy.context.view_layer.objects.active=objects[0]; bpy.ops.object.join()
        objects[0].name=(parent.name if parent else "static")+"_"+material.name

    def skin_x(y, z):
        widths = []
        for dy in (-.009, 0, .006):
            for dz in (-.006, 0, .006):
                point, *_ = tree.ray_cast(Vector((1.6, -z - dz, y + dy)), Vector((-1, 0, 0)))
                if point is None:
                    raise ValueError(f"No Cyan GT body skin at y={y + dy:.3f}, z={z + dz:.3f}")
                widths.append(point.x)
        return min(widths)

    px, _, pz = DOOR["pivot"]
    hardware = DOOR["hardware"]
    for y in hardware["hingeY"]:
        assert skin_x(y, pz) > px + hardware["knuckleR"], f"Hinge exposed at y={y}"
    def door_part(name, _, verts, faces, material, parent=None):
        if name.startswith("door_hinge_leaf_"):
            fitted = []
            for x, y, z in verts:
                tucked_z = z - .30 * max(0, z - rear_z(y) + .10)
                if tucked_z != z:
                    x += math.copysign(1, x) * (skin_x(y, tucked_z) - skin_x(y, z))
                fitted.append((x, y, tucked_z))
            verts = fitted
        return mesh(name, verts, faces, material, parent)

    build_conventional_door(collection, DOOR, skin_x, dark, door_part, lambda name, _, pos: pivot(name, pos))

    bpy.ops.object.select_all(action="DESELECT")
    suffix="-low" if low else ""
    bpy.ops.export_scene.gltf(filepath=str(OUT/(ID+suffix+".glb")),export_format="GLB",export_apply=True,export_yup=True)
    if not low:
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(ID+".blend")),compress=True)
        # Neutral product preview; lights/camera intentionally excluded from runtime GLB.
        scene=bpy.context.scene; scene.render.engine="CYCLES"; scene.cycles.samples=48; scene.cycles.use_denoising=False
        scene.render.resolution_x=1440; scene.render.resolution_y=860; scene.render.resolution_percentage=100
        scene.render.film_transparent=True; scene.world.color=(.45,.45,.45)
        for i,(loc,power,size) in enumerate([((-4,-2,7),1900,5),((4,-3,5),1500,4),((0,5,6),1400,4)]):
            bpy.ops.object.light_add(type="AREA",location=loc); ob=bpy.context.object; ob.data.energy=power; ob.data.shape="DISK"; ob.data.size=size
            ob.rotation_euler=(Vector((0,0,.7))-ob.location).to_track_quat("-Z","Y").to_euler()
        bpy.ops.object.camera_add(location=xyz((-7,3.5,8))); cam=bpy.context.object
        cam.rotation_euler=(Vector(xyz((0,.72,0)))-cam.location).to_track_quat("-Z","Y").to_euler(); cam.data.type="ORTHO"; cam.data.ortho_scale=6.25; scene.camera=cam
        scene.render.image_settings.file_format="PNG"; scene.render.filepath=str(OUT/"rear-preview.png"); bpy.ops.render.render(write_still=True)

build(False); build(True)
