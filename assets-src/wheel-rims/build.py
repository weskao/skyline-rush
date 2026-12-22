"""Build an editable Blender master in normalized rim space (outward = Blender -Y)."""
import json
import sys
from math import cos, sin, pi, tau, atan2, acos, radians
from pathlib import Path

import bpy
from mathutils import Vector, geometry

# Face, barrel, lip, bevel, metalness, roughness, dish. Colors are sRGB.
STYLES = {
    'arc-3': ('2f6fe6', '243647', '10aab0', '10aab0', .78, .32, .048),
    'fork-6': ('c59b68', '504137', 'e5caa0', 'e5caa0', .78, .33, .056),
    'lattice': ('167677', '303b42', 'c9d4da', 'c9d4da', .76, .31, .052),
    'slot-8': ('55344e', '333440', 'c9d4da', 'a86186', .67, .39, .041),
    'bridge-5': ('cbd4dc', '33414c', 'e5e8e7', 'e5e8e7', .78, .30, .050),
}


def circle(radius, n):
    return [Vector((radius*cos(tau*i/n), radius*sin(tau*i/n))) for i in range(n)]


def mirrored(half, angle):
    return half + [(x*cos(angle)+y*sin(angle), x*sin(angle)-y*cos(angle))
                   for x, y in reversed(half)]


def windows(style):
    if style == 'arc-3':
        # Mean of the concept's three crescents: pointed tip, long chord, rounded head (ARC_HEAD).
        arc = [(.823,.039),(.796,-.012),(.728,-.092),(.642,-.165),(.547,-.227),(.459,-.273),
               (.382,-.308),(.319,-.342),(.261,-.387),(.203,-.436),(.145,-.481),(.096,-.519),
               (.074,-.548),(.056,-.567),(.051,-.586),(.059,-.603),(.083,-.616),(.125,-.622),
               (.190,-.630),(.273,-.640),(.364,-.645),(.459,-.638),(.556,-.616),(.652,-.561),
               (.746,-.459),(.818,-.325),(.857,-.178),(.862,-.040),(.850,.041),(.835,.073)]
        # Chamfer width per point: a hairline on the chord, a broad teal bevel that wraps the
        # head and runs up the rim side, and a small round at the tip.
        chamfer = [.016,.011,.007,.006,.006,.006,.006,.006,.006,.006,.008,.014,.022,.030,.038,
                   .044,.048,.052,.054,.054,.052,.048,.043,.037,.031,.026,.021,.017,.013,.014]
        for i in range(3):
            yield i*tau/3, arc, chamfer, 'intake'
        return
    if style == 'slot-8':
        hole = []
        for i, (x, y) in enumerate([(.705,.084),(.509,.065),(.509,-.065),(.705,-.084)]):
            for j in range(4):
                a = (i+j/3)*pi/2
                hole.append((x+.075*cos(a), y+.075*sin(a)))
        for i in range(8):
            yield i*tau/8, hole, .011, 'recess'
        return
    if style == 'fork-6':
        gap = mirrored([(.310,.158),(.345,.115),(.387,.086),(.449,.064),
                        (.533,.053),(.603,.061),(.701,.101),(.795,.167),
                        (.898,.250),(.870,.350),(.834,.429)], tau/6)
        split = mirrored([(.668,.012),(.686,.031),(.891,.182),(.917,.164),(.932,.083)], 0)
        for i in range(6):
            a = pi/6 + i*tau/6
            yield a, gap, .029, 'forge'
            yield a, split, .014, 'forge'
        return
    if style == 'lattice':
        # Five machined Y forks. The four cells between each pair outline one X.
        step = tau/5
        split = mirrored([(.425,.008),(.454,.024),(.552,.068),(.596,.081),
                          (.842,.062),(.912,.055)], 0)
        core = mirrored([(.231,.125),(.242,.094),(.299,.073),(.388,.076),
                         (.513,.117),(.554,.15),(.55,.238),(.536,.378)], step)
        # bisection coordinates, with the shallow copper diagonal behind the fork
        flank = [(.606,.152),(.794,.133),(.87,.167),
                 (.853,.222),(.826,.248),(.655,.343),(.612,.364)]
        crown = mirrored([(.746,.009),(.839,.21),(.854,.225),(.894,.093)], 0)
        for i in range(5):
            angle = i*step
            yield angle, split, .019, 'fork'
            yield angle, core, .027, 'web'
            yield angle, flank, .014, 'web'
            yield angle+step, [(x,-y) for x,y in flank], .014, 'web'
            yield angle+step/2, crown, .011, 'crown'
        return
    step = tau / 5
    gap = mirrored([(.323,.155),(.356,.131),(.422,.119),(.573,.111),
                    (.79,.107),(.862,.118),(.887,.155),(.879,.208),
                    (.839,.337),(.772,.464)], step)
    slit = mirrored([(.367,.014),(.383,.034),(.41,.042),(.84,.037),
                     (.87,.029),(.881,.012)], 0)
    for i in range(5):
        yield i*step, gap, .018, 'bridge'
        yield i*step, slit, .008, 'red'


ARC_HEAD = 14  # index of the head apex in the arc-3 outline
ARC_FOOT = .92  # share of a blade's turn that is scoop; the rest is the wall up to the next edge
ARC_SHADE = ('2359c4', '18439e', '0f2c74')  # cavity shades of the face, one per .006 of scoop depth


def valley(r):
    """Clock angle of the arc-3 vane edge: a straight line from a window head, tangent near the hub."""
    return 2.5132 - acos(min(1, .338/r))


def inside(p, ring):
    """Even-odd test of a 2D point against a closed loop."""
    hit = False
    for a, b in zip(ring, ring[1:]+ring[:1]):
        if (a.y > p.y) != (b.y > p.y) and p.x < a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y):
            hit = not hit
    return hit


def outset(loop, width):
    def tangent(p, q):
        v = q-p
        return Vector((v.y, -v.x)).normalized()
    for i, p in enumerate(loop):
        a, b = tangent(loop[i-1], p), tangent(p, loop[(i+1) % len(loop)])
        yield p + (a+b)*(width / (1 + a.dot(b)))


def linear(hex_color):
    rgb = [v/255 for v in bytes.fromhex(hex_color)]
    return [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb] + [1]


def model(style, high):
    face, dark, lip, cut, metal, rough, dish = STYLES[style]
    verts, faces, colors = [], [], []
    rolls = {}
    crests = {}
    creases, creased = [], set()

    def loop(points, z):
        start = len(verts)
        for p in points:
            verts.append((p.x, -z(p), p.y))
        return list(range(start, len(verts)))

    def polygon(indices, color):
        faces.append(indices)
        colors.append(color)

    def join(a, b, color):
        for i in range(len(a)):
            polygon([a[i-1], a[i], b[i], b[i-1]], color)

    def lathe(profile, segments):
        rings = []
        for r, z, tint in profile:
            ring = loop(circle(r, segments), lambda p: z)
            if rings:
                if tint in ('91979c', '534e49', 'ab4516'):
                    # A raised land, two milled flanks and a recessed root per tooth.
                    pitch = segments//8
                    land = {'slot-8':'e75c1b', 'fork-6':'716d67', 'arc-3':'8e949a'}.get(style, 'c8ced0')
                    flank = {'slot-8':'91330d', 'fork-6':'2c2926', 'arc-3':'23272c'}.get(style, '444a50')
                    for i in range(segments):
                        phase = i % pitch
                        if phase <= pitch//2:
                            for step, scale, height in [(rings[-1],1.036,.021), (ring,1.,.017)]:
                                x, y, z0 = verts[step[i]]
                                verts[step[i]] = (x*scale, y-height, z0*scale)
                        if style == 'arc-3':
                            # Broad lands and narrow slots: turn the land's end and the slot root.
                            top = pitch//2
                            spot = 28*phase/top if phase <= top else 28+17*(phase-top)/(pitch-top)
                            turn = radians(spot - 45*phase/pitch)
                            for step in (rings[-1], ring):
                                x, y, z0 = verts[step[i]]
                                verts[step[i]] = (x*cos(turn)-z0*sin(turn), y, x*sin(turn)+z0*cos(turn))
                        indices = [rings[-1][i-1],rings[-1][i],ring[i],ring[i-1]]
                        polygon(indices, land if 0 < phase <= pitch//2 else flank)
                else:
                    join(rings[-1], ring, tint)
            rings.append(ring)
        return rings

    # The brake sweeps up to z=.00187 at r=.37-.84. Relieve the back, never the rig.
    def offset(p):
        return abs((atan2(p.y,p.x) - pi/2 + pi/5) % (tau/5) - pi/5)

    def web(p):
        return p.length > .548 and p.length*sin(offset(p)) > .134

    hub = {'arc-3':.29,'fork-6':.264,'bridge-5':.303,'lattice':.203,'slot-8':.363}[style]

    def relief(p):
        # Overlapping arc-3 turbine blades: each falls away in one long scoop, then a short wall
        # climbs to the next blade's edge. The wall faces the hub and fades out at the head.
        turn = (pi/2 - atan2(p.y,p.x) - valley(p.length))*3/tau % 1
        lift = (1-2*sin(pi/2*turn/ARC_FOOT) if turn < ARC_FOOT
                else 1-2*cos(pi/2*(turn-ARC_FOOT)/(1-ARC_FOOT)))
        return (.026*lift-.002)*sin(pi*min(1, max(0, (p.length-hub)/(.74-hub))))

    def surface(p, limit=True):
        t = min(1, max(0, (p.length-hub)/.55))
        z = .076 - dish*(1-t)**2
        if style == 'arc-3':
            z += relief(p)
        if style == 'fork-6':
            z += .004*sin(t*pi*2-.2)*sin(t*pi)
        if style == 'slot-8':
            z -= .007*sin(2*pi*t)*sin(t*pi)
        if style == 'lattice' and web(p):
            # Opposite diagonals rise and return to the same shallow crossing.
            a = (atan2(p.y,p.x)-pi/2) % (tau/5) - pi/5
            z -= .037 - .007*sin(10*a)*sin(16*(p.length-.708))
        return max(.021, min(.081,z)) if limit else z

    n = 96 if high else {'lattice':35,'fork-6':42,'bridge-5':35,'arc-3':42,'slot-8':36}.get(style,48)
    k = 64 if high else 24
    copper = 'ad6335'
    inner_gold, front_copper = 'b66c2f', 'e47730'
    barrel_tint = {'fork-6':copper, 'lattice':'126064','slot-8':'827873'}.get(style,dark)
    profiles = {
        'arc-3': [(.927,.065,None),(.951,.078,'102140'),(.972,.079,'008e94'),(.985,.083,lip)],
        'fork-6': [(.960,.076,None),(.968,.072,'80502a'),(.987,.083,'b99062')],
        'bridge-5': [(.933,.076,None),(.948,.078,dark),(.963,.083,lip)],
        'lattice': [(.947,.079,None),(.967,.083,lip)],
        'slot-8': [(.818,.054,None),(.827,.028,'281625'),(.839,.076,'6d686a'),
                   (.862,.083,'bdb8b8'),(.886,.037,'605b59'),(.903,.082,'d8d4d1'),
                   (.958,.076,'9d9999'),(.962,.068,'484341'),(.983,.083,'f2efea')],
    }
    wall = [(1,.053,lip),(1,-.68,barrel_tint),(.947,-.68,barrel_tint),
            (.899,-.29,barrel_tint),(.938,.005,barrel_tint)]
    if style == 'bridge-5':
        wall[3:4] = [(.898,-.41,dark),(.913,-.375,'465361'),(.892,-.22,dark),
                     (.909,-.196,'465361'),(.892,-.067,dark)]
    if style == 'fork-6':
        # Turn the inner ledge toward the windows and undercut the copper wall above it.
        wall[3:] = [(.888,-.316,'592f1c'),(.937,-.245,inner_gold),
                    (.923,-.100,'904620'),(.950,.005,front_copper)]
    if style == 'arc-3':
        # One machined step behind the windows; the saved rings carry the face's curve.
        wall[3:4] = [(.891,-.47,'3a4046'),(.932,-.42,'8e98a3'),(.889,-.12,'2a3036')]
    barrel = lathe(profiles[style]+wall, n)
    steel = '91979c'
    if style == 'bridge-5':
        steps = [(.284,.011,'242931'),(.232,.008,'202630'),(.176,.025,'151b25'),
                 (.157,.069,'14171f'),(.136,.072,'303540')]
    elif style == 'slot-8':
        steps = [(.348,.012,'321825'),(.338,.052,'70240c'),(.324,.067,'ca7742'),(.309,.047,'76250d'),
                 (.268,.056,'ab4516'),(.249,.039,'752311'),(.237,.067,'ea5c1c'),
                 (.222,.068,'411727'),(.138,.072,face)]
    elif style == 'arc-3':
        # Teal collar, dark recess, castellated steel ring, plain ring and a flat cap.
        steps = [(.258,.042,lip),(.248,.020,'0a1022'),(.232,.050,'3a3f46'),
                 (.180,.054,steel),(.150,.064,'7e858c'),(.137,.072,'9da3a9')]
    else:
        collar = {'fork-6':'715237','lattice':'15656a'}[style]
        cap = '908b82' if style == 'fork-6' else '96999c'
        steps = [(hub-.014,.01,dark),(hub-.03,.027,collar),
                 (hub-.044,.053,'37383b'),(.177,.06,'534e49' if style=='fork-6' else steel),
                 (.154,.039,'565352' if style=='fork-6' else '545b64'),(.132,.072,cap)]
        if style == 'lattice':
            steps = [(.181,.011,'126064'),(.15,.061,steel),(.137,.048,'5c6264'),(.13,.072,'c9d4da')]
    seat = lathe([(hub,.076-dish,None)]+steps, k)
    cap_face = len(faces)
    polygon(seat[-1], '202125' if style == 'fork-6' else steps[-1][-1])
    # Spend the fork's segments on the visible rings. The 16-sided bore clears the .072 axle.
    rear_segments = 16 if style in ('fork-6', 'arc-3') and not high else k
    rear = lathe([(hub,.005,None), (.135,.004,dark), (.098,.068,dark)], rear_segments)
    polygon(rear[-1], dark)
    front_loops, back_loops = [[barrel[0], seat[0]], [barrel[-1], rear[0]]]
    for angle, outline, bevel, kind in windows(style):
        a = angle + pi/2
        path = [Vector((x*cos(a)-y*sin(a), x*sin(a)+y*cos(a))) for x, y in outline]
        if sum(x.cross(y) for x, y in zip(path, path[1:]+path[:1])) < 0:
            path.reverse()
        normals = [v-p for v,p in zip(outset(path, 1.),path)]
        if kind == 'intake':
            rim = [p+w*v for p,w,v in zip(path,bevel,normals,strict=True)]
        elif kind == 'forge':
            # Broad rolls at the roots narrow to a cut line where the forks meet the lip.
            rim = [p+v*bevel*(1+.90*max(0, (.70-p.length)/.4) - .62*max(0, (p.length-.67)/.25))
                   for p,v in zip(path,normals)]
        else:
            rim = list(outset(path, bevel))
        edge = loop(rim, surface)
        if kind == 'intake':
            crest = [p+v.normalized()*min(.06,.914-p.length) for p,v in zip(rim,normals)]

            def spot(r):
                t = pi/2 - valley(r) + angle
                return Vector((r*cos(t), r*sin(t)))
            # The crease leaves the head apex along a crown edge, then runs on as mesh edges.
            apex = rim[ARC_HEAD]
            assert (apex-spot(apex.length)).length < .003, (apex.length, pi/2-atan2(apex.y, apex.x)+angle)
            crest[ARC_HEAD] = spot(.542)
            crown = loop(crest, surface)
            crests.update((i, v.normalized()) for i, v in zip(crown, normals))
            join(crown, edge, face)
            front_loops.append(crown)
            creases.append([edge[ARC_HEAD], crown[ARC_HEAD]]
                           + loop([spot(r) for r in (.49,.44,.40,.366)], surface))
        else:
            front_loops.append(edge)
        slope = {'forge':.98,'fork':1.1,'web':1.05,'recess':.58}.get(kind,.67)
        if kind == 'intake':
            shoulder = [loop([p], lambda p: max(.013,surface(p)-max(.009,.5*w)))[0]
                        for p,w in zip(path,bevel)]
        else:
            shoulder = loop(path, lambda p: max(.013,surface(p)-bevel*slope))
        if style != 'bridge-5':
            for i, v in enumerate(normals):
                rolls[edge[i]] = (v.normalized(), kind, True)
                rolls[shoulder[i]] = (v.normalized(), kind, False)
        if kind in ('web','crown'):
            for i, p in enumerate(path):
                mid = (p+path[i-1])/2
                polygon([edge[i-1],edge[i],shoulder[i],shoulder[i-1]],
                        'c46024' if web(mid) and min(p.length, path[i-1].length) < .838 and web(p) and web(path[i-1]) else face)
        else:
            join(edge, shoulder, {'bridge':'49515e','red':'8b1326','fork':face,
                                  'forge':'c08750','recess':'794766'}.get(kind,cut))
        if kind == 'forge':
            path = [p-v*(.012+.023*max(0, (.63-p.length)/.30)) for p,v in zip(path,normals)]
        elif kind == 'intake':
            # A narrow machined return. It thins out where the tip is too slim for a full step.
            # The chord side leans back as a broad bright wall; the rim side stays steep.
            lean = [.020]*(ARC_HEAD-3) + [.016,.012] + [.008]*len(path)
            path = [p-v*min(w,.004+.1*(p-path[0]).length) for p,v,w in zip(path,normals,lean)]
        elif kind in ('bridge','red','recess'):
            depth = {'bridge':.033,'red':.012,'recess':.038}[kind]
            path = list(outset(path,-depth))
        if kind in ('red','intake'):
            step = loop(path,lambda p: max(.011,surface(p)-.035))
            join(shoulder,step,'ced6dc' if kind == 'intake' else 'b43239')
            shoulder = step
        back = loop(path, lambda p: .005)
        join(shoulder, back, {'forge':copper,'recess':'43243c','web':'214249',
                              'crown':'87472b','fork':'0b4d53','intake':'232732'}.get(kind,dark))
        back_loops.append(back)

    skin_start = len(faces)
    for loops, tint in [(front_loops, face), (back_loops, dark)]:
        flat = [i for ring in loops for i in ring]
        seams = []
        borders = []
        start = 0
        for ring in loops:
            borders.append(list(range(start, start + len(ring))))
            start += len(ring)
        if tint == face and style == 'slot-8':
            flat.extend(loop(circle(.397, n), surface))
        if tint == face and style == 'arc-3':
            # Support the return from the turbine vane to the circular seating face.
            flat.extend(loop(circle(.325, k), surface))
            for crease in creases:
                flat.extend(crease[2:])
                creased.update(crease)
                seams += [(flat.index(a), flat.index(b)) for a, b in zip(crease[1:], crease[2:])]
            # Carry the blade's curve between the loops instead of across long triangles.
            taken = [Vector((verts[i][0], verts[i][2])) for i in flat]
            holes = [[Vector((verts[i][0], verts[i][2])) for i in ring] for ring in loops[2:]]
            # Rows follow the vane (constant turn), so no triangle cuts across the scoop.
            for r in (.37, .43, .49, .55, .61):
                for turn in [j+t for j in range(3) for t in (.12, .25, .38, .5, .62, .75, .84, ARC_FOOT)]:
                    t = pi/2 - valley(r) - turn*tau/3
                    p = Vector((r*cos(t), r*sin(t)))
                    if min((p-q).length for q in taken) > .05 and not any(inside(p, h) for h in holes):
                        taken.append(p)
                        flat.extend(loop([p], surface))
        if tint == face and style == 'fork-6':
            for r in (.425, .606):
                flat.extend(loop(circle(r, 6), lambda p: surface(p)+.008))
        if tint == face and style == 'lattice':
            for r in (.302, .398, -.706):
                points = [Vector((-p.y,p.x)) for p in circle(r, 5)]
                flat.extend(loop(points, lambda p: surface(p)+.007))
        points = [Vector((verts[i][0], verts[i][2])) for i in flat]
        _, _, tris, sources, _, regions = geometry.delaunay_2d_cdt(points, seams, borders, 0, 1e-6)
        for tri, region in zip(tris, regions, strict=True):
            if region != [0]:  # inside the face and outside every window
                continue
            ids = [flat[sources[i][0]] for i in tri]
            color = tint
            if style == 'lattice' and tint == face:
                center = sum((Vector((verts[i][0], verts[i][2])) for i in ids), Vector((0,0)))/3
                color = lip if center.length < .875 and not web(center) else face
                if web(center) and center.length < .882:
                    color = 'c46024'
            polygon(ids, color)

    name = style + ('.HIGH' if high else '.LOW')
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    assert not mesh.validate(), name
    returns = {'c46024':'722c0a', 'c08750':'654221', '167677':'0a4147',
               '794766':'422138', '10aab0':'056a72'}
    attr = mesh.color_attributes.new(name='Finish', type='FLOAT_COLOR', domain='CORNER')
    for poly, tint in zip(mesh.polygons, colors, strict=True):
        for idx in poly.loop_indices:
            color = tint
            if style == 'lattice' and tint == lip:
                x, _, z = verts[mesh.loops[idx].vertex_index]
                # The machined silver forks taper into the anodized center boss.
                if .19**2 < x*x + z*z < .215**2:
                    color = '0e535b'
            v = mesh.loops[idx].vertex_index
            if style == 'arc-3' and tint == face and poly.index > cap_face:
                # Baked cavity shade: a scoop darkens toward the foot of the next blade's wall.
                x, _, z = verts[v]
                color = (face, *ARC_SHADE)[max(0, min(3, int(-relief(Vector((x,z)))/.006)))]
            if v in rolls and not rolls[v][2] and poly.index < skin_start:
                color = returns.get(tint, color)
            if tint == inner_gold and verts[v][1] > .30:
                color = 'ff9047'
            if tint == 'c08750' and rolls[v][2] and verts[v][1] > -.071:
                color = 'dbb77f'
            attr.data[idx].color = linear(color)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=.52)
    if style != 'bridge-5':
        # Keep the shoulder, face and sidewall normals independent at each machined edge.
        custom = [normal.vector.copy() for normal in mesh.corner_normals]
        front = Vector((0,-1,0))
        dx, dy = Vector((.001,0)), Vector((0,.001))
        for poly, tint in zip(mesh.polygons, colors, strict=True):
            for idx in poly.loop_indices:
                v = mesh.loops[idx].vertex_index
                x, y, z = verts[v]
                p = Vector((x,z))
                radial = Vector((x,0,z)).normalized()
                if style == 'fork-6' and tint == lip:
                    custom[idx] = (front+radial*(.90 if p.length > .99 else .16)).normalized()
                    continue
                if tint in (inner_gold, front_copper):
                    # Roll each lathed shoulder into its recess. Keep the groove edge sharp.
                    if tint == inner_gold:
                        rise = 1.78 if p.length < .90 else .80
                    else:
                        rise = .74 if p.length < .94 else 1.40
                    custom[idx] = (front*rise-radial).normalized()
                    continue
                if poly.index == cap_face or (style == 'slot-8' and poly.index < cap_face and tint == face):
                    custom[idx] = (front + radial*{'slot-8':.046, 'fork-6':-.036, 'arc-3':.05}.get(style,.255)).normalized()
                    continue
                skin = poly.index >= skin_start and poly.normal.y < 0
                if style == 'fork-6' and skin and p.length < .95:
                    slope = 1.1 if p.length < .28 else (.055+.65*max(0, (.55-p.length)/.30))
                    custom[idx] = (front-radial*slope).normalized()
                if style == 'arc-3' and (skin or tint == face and poly.index > cap_face):
                    # Continue the swept surface across the long triangles between openings.
                    if v in creased:
                        # Sample on this polygon's side so the crease keeps two normals.
                        centre = sum((Vector((verts[i][0],verts[i][2])) for i in poly.vertices),
                                     Vector((0,0)))/len(poly.vertices)
                        p += (centre-p).normalized()*.004
                    nx = (surface(p-dx,False)-surface(p+dx,False))/.002
                    ny = (surface(p-dy,False)-surface(p+dy,False))/.002
                    direction = Vector((nx,-1,ny)) - radial*.30
                    if not skin:
                        axis = crests[v] if v in crests else rolls[v][0]
                        direction -= Vector((axis.x,0,axis.y))*(.01 if v in crests else .06)
                    custom[idx] = direction.normalized()
                    continue
                if style == 'slot-8' and skin:
                    slope = .26*(.666-p.length)/.265
                    custom[idx] = (front-radial*slope).normalized()
                if v not in rolls:
                    continue
                axis, role, top = rolls[v]
                into = Vector((-axis.x,0,-axis.y))
                if skin and top:
                    slope = {'forge':.102,'fork':.055,'web':.085,'crown':.102,'recess':.03}[role]
                    custom[idx] = (custom[idx]+into*slope).normalized()
                elif poly.normal.y < -.03:
                    tilt = (.13 if top else 1.18) if role == 'forge' else (.27 if top else 1.51)
                    custom[idx] = (front+into*tilt).normalized()
        mesh.normals_split_custom_set(custom)
    obj.select_set(False)
    mat = bpy.data.materials.new(style)
    mat.use_nodes = True
    mat.use_backface_culling = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    vertex = tree.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name = 'Finish'
    tree.links.new(vertex.outputs['Color'], bsdf.inputs['Base Color'])
    mesh.materials.append(mat)
    if style == 'lattice':
        alt = mesh.color_attributes.new(name='Titanium', type='FLOAT_COLOR', domain='CORNER')
        for dest, src in zip(alt.data, mesh.color_attributes['Finish'].data, strict=True):
            dest.color = linear('505b65') if src.color[0] > src.color[1] + .03 else src.color
        mesh.color_attributes.active_color_index = 0
    if high:
        mod = obj.modifiers.new('Edge polish', 'BEVEL')
        mod.width, mod.segments = .002, 3
    mesh.calc_loop_triangles()
    print(name, len(mesh.loop_triangles), 'triangles')
    return obj


def main():
    directory = Path(sys.argv[-1])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(directory/'datum.glb'))
    gauges = bpy.data.collections.new('Fit only • eeaaf2ed')
    bpy.context.scene.collection.children.link(gauges)
    for obj in list(bpy.context.scene.objects):
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
        gauges.objects.link(obj)
        obj.name = 'Original ' + obj.name
    for name, (points, triangles) in json.loads((directory/'fixtures.json').read_text()).items():
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x,-z,y) for x,y,z in points], [], triangles)
        obj = bpy.data.objects.new(name, mesh)
        gauges.objects.link(obj)
        obj.display_type = 'WIRE'
    gauges.hide_select = gauges.hide_render = gauges.hide_viewport = True
    bpy.ops.object.select_all(action='DESELECT')
    for i, style in enumerate(STYLES):
        model(style, True).hide_set(True)
        obj = model(style, False)
        obj.hide_set(i != 0)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(directory/'wheel-rims.blend'), compress=True)


main()
