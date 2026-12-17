"""Replace the fused scan's glass and engine vents with continuous curved panels."""
import math

import bmesh
import bpy
from mathutils import Vector

from roadster_geom import loft, merge, part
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


def deck_height(d):
    return 1.294 - .22 * (d - 1) - .045 * (d - 1)**2


def deck_width(d):
    return .535 - .09 * (d - .8) - .17 * max(0, (d - 1.36) / .39)**2


def build(body, collection):
    # Remove the scanned ribs and recesses beneath the new panels. Keep a flange at each edge.
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    for v in mesh.verts:
        x, f, h = v.co
        w = abs(x)
        d = -f
        if .72 < d < 1.89 and w < .63 and h > 1.02:
            # Sink only the overlap beneath the recessed duct walls.
            blend = min(1, (d - .72) / .08, (1.89 - d) / .14, (.63 - w) / .080)
            inset = min(1, (d - .845) / .031, (1.712 - d) / .09, (deck_width(d) - .011 - w) / .039)
            target = deck_height(d) - .13*x*x - .006 - .106 * max(0, inset)
            v.co.z += blend * (target - h)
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
        return ((.849 < -f < 1.72 and w < deck_width(-f) - .018 and h > .99)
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


def vents(collection):
    # Tripo sections in metres, measured aft from the car centre. Depths from the
    # spine in mm distinguish the two scoops from the three diagonal side ducts.
    deck = collection.objects['solar_deck']
    rows = []
    for d, centre, recess, shoulder, channel in [
        (.800, 0,  0,  0,  0), (.836, 0,  1,  1,  2), (.860, 0, 38, 32, 48),
        (.884, 0, 48, 35, 78), (.942, 0, 56, 33, 82), (1.046, 0, 57, 31, 76),
        (1.087, 0, 50, 30, 42), (1.104, 0, 26, 29, 41), (1.117, 0, 23, 28, 78),
        (1.189, 0, 22, 26, 83), (1.246, 0, 21, 23, 82), (1.255, 0, 23, 22, 81),
        (1.274, 0, 47, 21, 79), (1.342, 0, 49, 19, 39), (1.357, 0, 49, 18, 38),
        (1.370, 0, 49, 18, 76), (1.489, 0, 47, 16, 74), (1.531, 0, 42, 16, 63),
        (1.568, 1, 21, 17, 30), (1.592, 9, 12, 14, 19), (1.741, 9, 9, 9, 11),
    ]:
        w = deck_width(d) - .047 * max(0, (.86 - d) / .06)**2
        # The outboard vanes sweep aft while the transverse lips bow forward.
        sweep = min(.127, (d - .8) * .65, (1.741 - d) * .53)
        edge = min(1, (d - .8) / .06, (1.741 - d) / .12)
        lip = min(shoulder, 29)
        section = [(0, centre, 0), (.014, centre + 1, 0), (.020, lip, 0),
                   (.034, lip, 0), (.045, recess, 0), (.26*w, recess - 2, -.009*edge),
                   (.45*w, recess, -.006*edge), (.48*w, lip - 4*edge, 0), (.61*w, shoulder - 9*edge, 0),
                   (.69*w, shoulder + 2, 0), (.71*w, channel, .04*sweep),
                   (.91*w, channel, .92*sweep), (.94*w, 6, sweep), (w, 2, sweep)]
        row = []
        for x, depth, offset in section:
            # The painted roof overhangs the front of the well between the side rails.
            offset += .043 * (1 - (x / w)**2) * max(0, (1.1 - d) / .3)
            row.append((x, deck_height(d + offset) - depth*.001 - .13*x*x, d + offset))
        rows.append([(-x, y, z) for x, y, z in row[:0:-1]] + row)
    verts, faces = loft(rows, False)
    local = [(x, h - deck.location.z, d + deck.location.y) for x, h, d in verts]
    graphite = make_materials({'solar_graphite': ((.019, .020, .022), .40, .39, {'cull': False})})
    hatch = part('solar_hatch', collection, local, faces, graphite['solar_graphite'], deck)
    if hatch.data.polygons[0].normal.z < 0:
        hatch.data.flip_normals()
    rim = hatch.modifiers.new('Recess return', 'SOLIDIFY')
    rim.thickness, rim.use_rim_only = .025, True
    bpy.context.view_layer.objects.active = hatch
    bpy.ops.object.modifier_apply(modifier=rim.name)
    hatch.data.set_sharp_from_angle(angle=math.radians(39))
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
        elif abs(x) < .64 and -1.88 < y <= -.8 and z > 1.025 and normal.z > .46:
            # Continue the deck curvature across the clamshell seam and the vent flange.
            slope = -.22 + .09 * (y + 1)
            target = Vector((.26 * x, slope, 1)).normalized()
            weight = min(1, (.64 - abs(x)) / .091, (1.88 + y) / .1)
            normal = normal.lerp(target, weight).normalized()
        normals.append(normal)
    mesh.normals_split_custom_set(normals)
