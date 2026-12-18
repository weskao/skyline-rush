"""Build an editable Blender master in normalized rim space (outward = Blender -Y)."""
import json
import sys
from math import cos, sin, pi, tau, atan2
from pathlib import Path

import bpy
from mathutils import Vector, geometry

# Face, barrel, lip, bevel, metalness, roughness, dish. Colors are sRGB.
STYLES = {
    'arc-3': ('2054af', '243647', '39cabb', '39cabb', .71, .38, .048),
    'fork-6': ('d8ad78', '504137', 'e5caa0', 'e5caa0', .62, .47, .056),
    'lattice': ('167677', '303b42', 'c9d4da', 'c9d4da', .66, .50, .052),
    'slot-8': ('693b5c', '333440', 'c9d4da', 'a86186', .56, .53, .041),
    'bridge-5': ('cbd4dc', '33414c', 'e5e8e7', 'e5e8e7', .78, .30, .050),
}


def circle(radius, n):
    return [Vector((radius*cos(tau*i/n), radius*sin(tau*i/n))) for i in range(n)]


def mirrored(half, angle):
    return half + [(x*cos(angle)+y*sin(angle), x*sin(angle)-y*cos(angle))
                   for x, y in reversed(half)]


def windows(style):
    if style == 'arc-3':
        # A pinched, swept intake. The inside curve turns before the outside lip.
        arc = [(.862,.024),(.88,-.037),(.87,-.153),(.839,-.265),(.788,-.361),
               (.718,-.447),(.632,-.52),(.536,-.574),(.429,-.612),(.327,-.631),
               (.23,-.632),(.158,-.614),(.132,-.59),(.135,-.555),(.17,-.49),
               (.217,-.426),(.285,-.372),(.362,-.327),(.456,-.28),(.536,-.238),
               (.612,-.199),(.682,-.15),(.749,-.084),(.807,-.018),(.835,.025)]
        for i in range(3):
            yield i*tau/3, arc, .022, 'intake'
        return
    if style == 'slot-8':
        hole = []
        for i, (x, y) in enumerate([(.715,.096),(.505,.081),(.505,-.081),(.715,-.096)]):
            for j in range(4):
                a = (i+j/3)*pi/2
                hole.append((x+.065*cos(a), y+.065*sin(a)))
        for i in range(8):
            yield i*tau/8, hole, .016, 'recess'
        return
    if style == 'fork-6':
        gap = mirrored([(.29,.156),(.308,.121),(.35,.088),(.424,.065),
                        (.506,.058),(.589,.074),(.685,.122),(.797,.196),
                        (.86,.254),(.865,.28),(.839,.348),(.804,.417)], tau/6)
        split = mirrored([(.688,.008),(.706,.029),
                          (.881,.168),(.9,.158),(.911,.11)], 0)
        for i in range(6):
            a = pi/6 + i*tau/6
            yield a, gap, .029, 'forge'
            yield a, split, .014, 'forge'
        return
    if style == 'lattice':
        # Five machined Y forks. The four cells between each pair outline one X.
        step = tau/5
        split = mirrored([(.442,.009),(.47,.024),(.564,.069),(.608,.077),
                          (.842,.062),(.912,.055)], 0)
        core = mirrored([(.221,.119),(.236,.101),(.287,.073),(.388,.069),
                         (.518,.118),(.554,.15),(.546,.226),(.535,.38)], step)
        # bisection coordinates, with the shallow copper diagonal behind the fork
        flank = [(.606,.146),(.8,.136),(.866,.151),(.877,.188),
                 (.86,.225),(.834,.257),(.66,.36),(.6,.377)]
        crown = mirrored([(.747,.011),(.839,.229),(.864,.243),(.887,.163),(.893,.084)], 0)
        for i in range(5):
            angle = i*step
            yield angle, split, .019, 'fork'
            yield angle, core, .029, 'web'
            yield angle, flank, .016, 'web'
            yield angle+step, [(x,-y) for x,y in flank], .016, 'web'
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
                if tint in ('91979c','534e49','ab4516'):
                    for i in range(segments):
                        key = i % (segments//8) == 0
                        if key:
                            verts[ring[i-1]] = (verts[ring[i-1]][0], -z-.009, verts[ring[i-1]][2])
                        polygon([rings[-1][i-1],rings[-1][i],ring[i],ring[i-1]],
                                ('ff8035' if style=='slot-8' else '424448') if key else tint)
                else:
                    join(rings[-1], ring, tint)
            rings.append(ring)
        return rings

    # The brake sweeps up to z=.00187 at r=.37-.84. Relieve the back, never the rig.
    def offset(p):
        return abs((atan2(p.y,p.x) - pi/2 + pi/5) % (tau/5) - pi/5)

    def web(p):
        return p.length > .548 and p.length*sin(offset(p)) > .134

    hub = {'arc-3':.298,'fork-6':.264,'bridge-5':.303,'lattice':.203,'slot-8':.363}[style]

    def surface(p):
        t = min(1, max(0, (p.length-hub)/.55))
        z = .076 - dish*(1-t)**2
        if style == 'arc-3':
            phase = 3*(atan2(p.y,p.x)-pi/2) + 3*t - 1.0
            z += (.032*sin(phase)-.009)*sin(t*pi)
        if style == 'lattice' and web(p):
            z -= .032
        return max(.021, min(.081,z))

    n = 96 if high else {'lattice':35,'fork-6':36,'bridge-5':35,'arc-3':42,'slot-8':36}.get(style,48)
    k = 64 if high else (16 if style == 'lattice' else 24)
    copper = 'ad6335'
    barrel_tint = {'fork-6':copper, 'lattice':'126064','slot-8':'827873'}.get(style,dark)
    profiles = {
        'arc-3': [(.927,.069,None),(.945,.078,'102140'),(.96,.08,'119fa6'),(.982,.083,lip)],
        'fork-6': [(.949,.076,None),(.965,.077,copper),(.976,.083,lip)],
        'bridge-5': [(.933,.076,None),(.948,.078,dark),(.963,.083,lip)],
        'lattice': [(.946,.08,None),(.965,.083,lip)],
        'slot-8': [(.818,.066,None),(.833,.042,'513449'),(.853,.078,'a2948e'),
                   (.891,.082,lip),(.9,.063,'887976'),(.921,.082,'e7deda'),
                   (.952,.081,'c4bab8'),(.96,.077,'9c8f89'),(.971,.083,lip)],
    }
    wall = [(1,.053,lip),(1,-.68,barrel_tint),(.947,-.68,barrel_tint),
            (.899,-.29,barrel_tint),(.938,.005,barrel_tint)]
    if style in ('arc-3','bridge-5'):
        wall[3:4] = [(.898,-.41,dark),(.913,-.375,'465361'),(.892,-.22,dark),
                     (.909,-.196,'465361'),(.892,-.067,dark)]
    if style == 'fork-6':
        wall[3:4] = [(.902,-.385,copper),(.923,-.36,'70361f'),(.903,-.265,copper)]
    barrel = lathe(profiles[style]+wall, n)
    steel = '91979c'
    if style == 'bridge-5':
        steps = [(.284,.011,'242931'),(.232,.008,'202630'),(.176,.025,'151b25'),
                 (.157,.069,'14171f'),(.136,.072,'303540')]
    elif style == 'slot-8':
        steps = [(.346,.012,'321825'),(.331,.046,'9c3616'),(.311,.059,'ca7742'),
                 (.28,.059,'ab4516'),(.258,.046,'92320e'),(.245,.062,'e65e1f'),
                 (.227,.071,'471c2e'),(.138,.072,face)]
    else:
        collar = {'fork-6':'49433e','arc-3':'39cabb','lattice':'15656a'}[style]
        cap = '25242a' if style == 'fork-6' else 'c9d4da'
        steps = [(hub-.014,.01,dark),(hub-.03,.027,collar),
                 (hub-.044,.053,'37383b'),(.19,.056,'534e49' if style=='fork-6' else steel),
                 (.155,.064,'25252a' if style=='fork-6' else '9da4aa'),(.133,.072,cap)]
        if style == 'lattice':
            steps = [(.181,.011,'126064'),(.166,.053,steel),(.14,.062,'41454a'),(.13,.072,cap)]
    seat = lathe([(hub,.076-dish,None)]+steps, k)
    polygon(seat[-1], steps[-1][-1])
    # Back of the lock clears the retained Riftfin axle.
    rear = lathe([(hub,.005,None), (.135,.004,dark), (.098,.068,dark)], k)
    polygon(rear[-1], dark)
    front_loops, back_loops = [[barrel[0], seat[0]], [barrel[-1], rear[0]]]
    for angle, outline, bevel, kind in windows(style):
        a = angle + pi/2
        path = [Vector((x*cos(a)-y*sin(a), x*sin(a)+y*cos(a))) for x, y in outline]
        if sum(x.cross(y) for x, y in zip(path, path[1:]+path[:1])) < 0:
            path.reverse()
        edge = loop(list(outset(path, bevel)), surface)
        front_loops.append(edge)
        shoulder = loop(path, lambda p: max(.013,surface(p)-bevel*(1.3 if kind in ('fork','web','forge') else .67)))
        if kind in ('web','crown'):
            for i, p in enumerate(path):
                mid = (p+path[i-1])/2
                polygon([edge[i-1],edge[i],shoulder[i],shoulder[i-1]],
                        'b86a43' if web(mid) else face)
        else:
            join(edge, shoulder, {'bridge':'49515e','red':'8b1326','fork':face,
                                  'forge':'c08750','recess':'663751'}.get(kind,cut))
        if kind in ('intake','bridge','red','recess','forge'):
            depth = {'intake':.013,'bridge':.033,'red':.012,'recess':.033,'forge':.019}[kind]
            path = list(outset(path,-depth))
        if kind in ('red','intake'):
            step = loop(path,lambda p: max(.011,surface(p)-.035))
            if kind == 'intake':
                for i, p in enumerate(path):
                    polygon([shoulder[i-1],shoulder[i],step[i],step[i-1]],
                            '008e94' if p.length > .67 else 'afbabc')
            else:
                join(shoulder,step,'b43239')
            shoulder = step
        back = loop(path, lambda p: .005)
        join(shoulder, back, {'forge':copper,'recess':'321b2d','web':'214249',
                              'crown':'87472b','fork':'0b4d53','intake':steel}.get(kind,dark))
        back_loops.append(back)

    for loops, tint in [(front_loops, face), (back_loops, dark)]:
        flat = [i for ring in loops for i in ring]
        borders = []
        start = 0
        for ring in loops:
            borders.append(list(range(start, start + len(ring))))
            start += len(ring)
        if tint == face and style in ('arc-3', 'slot-8'):
            for r in ((.364,.42,.909) if style=="arc-3" else (.395,)):
                flat.extend(loop(circle(r, n), surface))
        points = [Vector((verts[i][0], verts[i][2])) for i in flat]
        _, _, tris, sources, _, regions = geometry.delaunay_2d_cdt(points, [], borders, 0, 1e-6)
        for tri, region in zip(tris, regions, strict=True):
            if region != [0]:  # inside the face and outside every window
                continue
            ids = [flat[sources[i][0]] for i in tri]
            color = tint
            if style == 'lattice' and tint == face:
                center = sum((Vector((verts[i][0], verts[i][2])) for i in ids), Vector((0,0)))/3
                color = lip if center.length < .875 else face
                if web(center) and center.length < .895:
                    color = 'b86a43'
            polygon(ids, color)

    name = style + ('.HIGH' if high else '.LOW')
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    assert not mesh.validate(), name
    attr = mesh.color_attributes.new(name='Finish', type='FLOAT_COLOR', domain='CORNER')
    for poly, tint in zip(mesh.polygons, colors, strict=True):
        for idx in poly.loop_indices:
            color = tint
            if style == 'lattice' and tint == lip:
                x, _, z = verts[mesh.loops[idx].vertex_index]
                # The machined silver forks taper into the anodized center boss.
                if .19**2 < x*x + z*z < .215**2:
                    color = '0e535b'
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
    obj.select_set(False)
    mat = bpy.data.materials.new(style)
    mat.use_nodes = True
    mat.use_backface_culling = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    vertex = tree.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name = attr.name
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
