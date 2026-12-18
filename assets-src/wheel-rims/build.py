"""Build an editable Blender master in normalized rim space (outward = Blender -Y)."""
import json
import sys
from math import cos, sin, pi, tau, atan2
from pathlib import Path

import bpy
from mathutils import Vector, geometry

# Face, barrel, lip, bevel, metalness, roughness, dish. Colors are sRGB.
STYLES = {
    'arc-3': ('2359a3', '243647', '39cabb', '39cabb', .71, .38, .048),
    'fork-6': ('c6a36d', '504137', 'e5caa0', 'e5caa0', .62, .47, .056),
    'lattice': ('258c87', '303b42', 'c9d4da', 'c9d4da', .66, .50, .052),
    'slot-8': ('783b66', '333440', 'c9d4da', 'a86186', .56, .53, .041),
    'bridge-5': ('cbd4dc', '33414c', 'e5e8e7', 'e5e8e7', .78, .30, .050),
}


def circle(radius, n):
    return [Vector((radius*cos(tau*i/n), radius*sin(tau*i/n))) for i in range(n)]


def mirrored(half, angle):
    return half + [(x*cos(angle)+y*sin(angle), x*sin(angle)-y*cos(angle))
                   for x, y in reversed(half)]


def polar(points):
    return [(r*cos(a), r*sin(a)) for r, a in points]


def windows(style):
    if style == 'arc-3':
        arc = [(.81, 1.36*i/16) for i in range(17)]
        arc += [(.79,1.39), (.76,1.37), (.70,1.19), (.63,1.06), (.55,.91),
                (.48,.75), (.445,.61), (.44,.49), (.455,.37), (.50,.25),
                (.58,.14), (.67,.067), (.75,.012), (.79,-.022)]
        for i in range(3):
            yield i*tau/3, polar(arc), .015, None
        return
    if style == 'slot-8':
        hole = []
        for i, (x, y) in enumerate([(.76,.095),(.50,.095),(.50,-.095),(.76,-.095)]):
            for j in range(4):
                a = (i+j/3)*pi/2
                hole.append((x+.035*cos(a), y+.035*sin(a)))
        for i in range(8):
            yield i*tau/8, hole, .017, None
        return
    if style == 'fork-6':
        gap = mirrored([(.255,.083), (.30,.078), (.47,.064), (.535,.066),
                        (.61,.094), (.795,.191), (.833,.225), (.831,.28),
                        (.798,.354)], tau/6)
        split = mirrored([(.603,.01), (.624,.023), (.82,.111), (.856,.109), (.871,.082)], 0)
        for i in range(6):
            yield i*tau/6, gap, .015, None
            yield i*tau/6, split, .014, None
        return
    if style == 'lattice':
        # Four open cells meet at one raised crossing. No stacked or intersecting solids.
        step = tau/10
        core = [(.295,.196), (.48,.092), (.626,.29), (.626,step-.29),
                (.48,step-.092), (.295,step-.196)]
        flank = [(.585,.072), (.846,.052), (.691,.233)]
        crown = [(.75,.314), (.87,.154), (.87,step-.154)]
        for i in range(10):
            for cell in [core, flank, [(r,step-a) for r,a in flank], crown]:
                yield i*step, polar(cell), .010, None
        return

    # Half-profiles run from hub to lip. Reflect across the middle of the vent.
    step = tau / 5
    gap = mirrored([(.245,.162), (.29,.141), (.39,.126), (.53,.122),
                    (.74,.129), (.824,.155), (.849,.19), (.834,.271),
                    (.775,.411)], step)
    slit = mirrored([(.33,.016), (.345,.038), (.374,.045), (.53,.045),
                     (.81,.045), (.844,.037), (.86,.016)], 0)
    for i in range(5):
        yield i*step, gap, .014, None
        yield i*step, slit, .011, 'b43239'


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
                join(rings[-1], ring, tint)
            rings.append(ring)
        return rings

    # The brake sweeps up to z=.00187 at r=.37-.84. Relieve the back, never the rig.
    def crossing(p):
        return abs((atan2(p.y, p.x)-pi/2+pi/10) % (pi/5) - pi/10)

    def surface(p):
        t = min(1, max(0, (p.length-.21)/.63))
        z = .076 - dish*(1-t)**2
        if style == 'lattice':
            z -= .012*max(0, 1-abs(p.length-.69)/.23)
            if crossing(p) > .12:
                z += .020*max(0, 1-abs(p.length-.69)/.19)
        return z

    n = 96 if high else 40
    ring = 'ca7742' if style == 'slot-8' else cut
    barrel = lathe([(.911,.076,None), (.927,.064,dark), (.946,.083,lip),
                    (.981,.080,lip), (1,.036,cut), (1,-.68,dark),
                    (.946,-.68,dark), (.894,-.09,dark), (.894,.005,dark)], n)
    seat = lathe([(.21,.076-dish,None), (.189,.008,dark), (.162,.024,ring),
                  (.14,.021,ring), (.129,.060,dark), (.112,.072,lip)], 48 if high else 20)
    polygon(seat[-1], 'c9d4da' if style in ('arc-3','lattice') else dark)
    # Back of the lock clears the retained Riftfin axle.
    rear = lathe([(.21,.005,None), (.135,.004,dark), (.098,.068,dark)], 48 if high else 20)
    polygon(rear[-1], dark)
    front_loops, back_loops = [[barrel[0], seat[0]], [barrel[-1], rear[0]]]
    for angle, outline, bevel, inset in windows(style):
        a = angle + pi/2
        path = [Vector((x*cos(a)-y*sin(a), x*sin(a)+y*cos(a))) for x, y in outline]
        if sum(x.cross(y) for x, y in zip(path, path[1:]+path[:1])) < 0:
            path.reverse()
        edge = loop(list(outset(path, bevel)), surface)
        front_loops.append(edge)
        shoulder = loop(path, lambda p: surface(p)-bevel)
        join(edge, shoulder, cut)
        if inset:
            step = loop(list(outset(path, -.009)), lambda p: surface(p)-.026)
            join(shoulder, step, inset)
            shoulder = step
        back = loop(list(outset(path, -.009)) if inset else path, lambda p: .005)
        join(shoulder, back, 'ad6335' if style == 'fork-6' else dark)
        back_loops.append(back)

    for loops, tint in [(front_loops, face), (back_loops, dark)]:
        flat = [i for ring in loops for i in ring]
        borders = []
        start = 0
        for ring in loops:
            borders.append(list(range(start, start + len(ring))))
            start += len(ring)
        if tint == face and style in ('arc-3', 'slot-8'):
            for r in (.29, .38, .855):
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
                if .48 < center.length < .865 and crossing(center) > .062:
                    color = 'b86a43'
            polygon(ids, color)

    name = style + ('.HIGH' if high else '.LOW')
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    assert not mesh.validate(), name
    attr = mesh.color_attributes.new(name='Finish', type='FLOAT_COLOR', domain='CORNER')
    for poly, tint in zip(mesh.polygons, colors, strict=True):
        for idx in poly.loop_indices:
            attr.data[idx].color = linear(tint)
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
            dest.color = linear('505b65') if src.color[0] > src.color[1] else src.color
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
