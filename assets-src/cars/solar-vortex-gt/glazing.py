"""Replace the fused scan's glass and engine vents with continuous curved panels."""
import math

import bmesh
import bpy
from mathutils import Vector

from roadster_geom import merge, part
from roadster_materials import make_materials


def patch(rows, cols, point):
    verts = [point(i / rows, 2 * j / cols - 1) for i in range(rows + 1) for j in range(cols + 1)]
    faces = [(k, k + 1, k + cols + 2, k + cols + 1)
             for i in range(rows) for k in range(i * (cols + 1), i * (cols + 1) + cols)]
    return verts, faces


def windscreen(t, u):
    x = (.56 + .179 * t) * u
    f = .26 + .893 * t - (.046 + .185 * t) * u * u
    h = 1.251 - .497 * (f - .55) - .038 * (f - .55)**2 - .45 * max(0, .49 - f)**2
    return x, h - (.137 + .067 * t) * x*x, -f


def side_pane(side, t, u):
    h = 1.015 + .229 * t
    front = .637 - .424 * t - .044 * t**4
    rear = -.375 + .014 * t**6
    f = rear + (front - rear) * (u + 1) / 2
    x = .846 - .562 * (h - 1) - .073 * (f - .18)**2 + .004 * math.sin(math.pi * t)
    return side * x, h, -f


def deck_height(x, d):
    return 1.334 - .222 * (d - .83) - .102 * x*x


def deck_surface(t, u):
    x = (.526 - .07 * t - .167 * t**8) * u
    d = .803 + .936 * t - .069 * u*u * t**4
    return x, deck_height(x, d), d


def build(body, collection):
    # Remove the scanned ribs and recesses beneath the new panels. Keep a flange at each edge.
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    for v in mesh.verts:
        x, f, h = v.co
        w = abs(x)
        d = -f
        if .72 < d < 1.81 and w < .63 and h > 1.02:
            blend = min(1, (d - .72) / .09, (1.81 - d) / .11, (.63 - w) / .108)
            v.co.z += blend * (deck_height(x, d) - .009 - h)
        elif .21 < f < 1.17 and w < .74 and h > .88:
            target = 1.233 - .497 * (f - .55) - .038 * (f - .55)**2 - .193 * x*x
            if abs(h - target) < .062:
                blend = min(1, (f - .21) / .19, (1.17 - f) / .025, (.74 - w) / .07)
                v.co.z += blend * (target - h)
        elif -.46 < f < .57 and .64 < w < .89 and 1 < h < 1.267:
            target = .838 - .562 * (h - 1) - .073 * (f - .18)**2
            if abs(w - target) < .041:
                blend = min(1, (h - 1) / .025, (1.267 - h) / .022, (f + .46) / .08, (.57 - f) / .12)
                v.co.x += blend * (math.copysign(target, x) - x)

    def inside(v):
        x, f, h = v.co
        w = abs(x)
        return ((.86 < -f < 1.586 and w < .482 - .19 * (-f - .86) and h > 1.04)
                or (.30 < f < 1.085 - .48 * x*x and w < .488 + .18 * f and h > .915)
                or (-.34 < f < .56 - 1.95 * (h - 1.015) and .66 < w < .855 and 1.04 < h < 1.222))
    bmesh.ops.delete(mesh, geom=[face for face in mesh.faces if all(inside(v) for v in face.verts)], context='FACES')
    mesh.to_mesh(body.data)
    mesh.free()
    body.data.update()
    glass = make_materials({'solar_glass': ((.008, .011, .015), .14, .105,
                            {'coat': .52, 'coat_rough': .095, 'alpha': .85, 'cull': False})})['solar_glass']
    windows = [patch(10, 22, windscreen)]
    for side in (-1, 1):
        windows.append(patch(6, 9, lambda t, u: side_pane(side, t, u)))
    part('glass_canopy', collection, *merge(*windows), glass)


def vents(collection, mats):
    deck = collection.objects['solar_deck']

    def mounted(name, geom, mat):
        verts, faces = geom
        local = [(x, h - deck.location.z, d + deck.location.y) for x, h, d in verts]
        return part(name, collection, local, faces, mat, deck)

    hatch = mounted('solar_hatch', patch(10, 14, deck_surface), mats['solar_trim'])
    hatch.data.flip_normals()
    ribs = []
    for side in (-1, 1):
        for i in range(5):
            def blade(t, u):
                x = side * (.024 + (.39 - .025 * i) * (u + 1) / 2)
                d = .902 + .139 * i + .082 * t - .05 * abs(x)
                return x, deck_height(x, d) + .003 + .024 * t, d
            ribs.append(patch(1, 5, blade))
    louvres = mounted('solar_louvres', merge(*ribs), mats['solar_trim'])
    sheet = louvres.modifiers.new('Blade thickness', 'SOLIDIFY')
    sheet.thickness = .006
    bpy.context.view_layer.objects.active = louvres
    bpy.ops.object.modifier_apply(modifier=sheet.name)
    louvres.data.set_sharp_from_angle(angle=math.radians(40))
    for name in ('body', 'solar_roof_paint', 'solar_deck_paint'):
        roof_normals(collection.objects[name])


def roof_normals(obj):
    # Match the crown's shading across the split panels without smoothing over their return edges.
    mesh = obj.data
    origin = obj.parent.location if obj.parent else Vector()
    normals = []
    corners = mesh.corner_normals
    for loop in mesh.loops:
        x, y, z = mesh.vertices[loop.vertex_index].co + origin
        normal = corners[loop.index].vector.copy()
        if abs(x) < .66 and -.8 < y < .32 and z > 1.24 and normal.z > .48:
            # Slope of the fitted longitudinal section, eased into the side rails.
            slope = .36 * (y + .10) + 1.1 * max(0, y - .077)
            target = Vector((.244 * x, slope, 1)).normalized()
            weight = min(1, (.66 - abs(x)) / .09, (.32 - y) / .1, (y + .8) / .16)
            normal = normal.lerp(target, weight).normalized()
        normals.append(normal)
    mesh.normals_split_custom_set(normals)
