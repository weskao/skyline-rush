"""Fit the glazing and seat the original Tripo insert in the split deck."""
import math

import bmesh
from mathutils import Vector

import engine_cover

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


def build(body, collection):
    # Leave a narrow flange under the original insert and the fitted panes.
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    for v in mesh.verts:
        x, f, h = v.co
        w = abs(x)
        d = -f
        if .76 < d < 1.96 and w < .58 and h > .99:
            inset = engine_cover.margin(x, d)
            if inset > -.01:
                v.co.z = max(1.004, h - .062 * min(1, (inset + .01) / .045))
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
        return ((.76 < -f < 1.96 and w < .56 and h > .91 and engine_cover.margin(x, -f) > .017)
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
    engine_cover.build(collection)
    for name in ('body', 'solar_roof_paint', 'solar_deck_paint'):
        roof_normals(collection.objects[name])


def roof_normals(obj):
    # Match the crown's shading across the split panels without smoothing over their return edges.
    mesh = obj.data
    origin = obj.parent.location if obj.parent else Vector()
    normals = []
    corners = mesh.corner_normals
    # Filter only shallow changes in reflection. Never drag the silhouette or bridge a sharp edge.
    neighbors = [[] for _ in mesh.vertices]
    for edge in mesh.edges:
        a, b = edge.vertices
        if not edge.use_edge_sharp:
            neighbors[a].append(b)
            neighbors[b].append(a)
    fair = [v.normal.copy() for v in mesh.vertices]

    def smooth(i, n):
        total = n.copy()
        for j in neighbors[i]:
            weight = min(1, max(0, (n.dot(fair[j]) - .9) * 14))
            total += fair[j] * weight
        return total.normalized()

    for _ in range(3):
        fair = [smooth(i, n) for i, n in enumerate(fair)]
    for loop in mesh.loops:
        x, y, z = mesh.vertices[loop.vertex_index].co + origin
        normal = corners[loop.index].vector.copy()
        if z > .18 and normal.dot(fair[loop.vertex_index]) > .95:
            normal = normal.lerp(fair[loop.vertex_index], .84).normalized()
        if abs(x) < .66 and -.8 < y < .32 and z > 1.24 and normal.z > .48:
            # Slope of the fitted longitudinal section, eased into the side rails.
            slope = .36 * (y + .10) + 1.1 * max(0, y - .077)
            target = Vector((.244 * x, slope, 1)).normalized()
            weight = min(1, (.66 - abs(x)) / .09, (.32 - y) / .1, (y + .8) / .16)
            normal = normal.lerp(target, weight).normalized()
        elif abs(x) < .67 and -2.09 < y <= -.8 and 1.01 < z < 1.36 and normal.z > .35:
            # Continue the deck curvature across the clamshell seam and the vent flange.
            slope = -.22 + .09 * (y + 1) + .24 * max(0, -y - 1.31)
            target = Vector((.26 * x, slope, 1)).normalized()
            weight = min(1, (.67 - abs(x)) / .1, (2.09 + y) / .15)
            normal = normal.lerp(target, weight).normalized()
        normals.append(normal)
    mesh.normals_split_custom_set(normals)
