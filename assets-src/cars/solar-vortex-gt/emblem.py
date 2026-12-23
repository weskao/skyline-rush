"""The car's own raised emblem on the panels badge.py clears: nine flames turning round a burning core.

The body and its paint are mirrored, so a design that turns needs a mesh of its own. Artwork: emblem_art.py."""
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import badge
import emblem_art as art
from roadster_materials import make_materials

DISCS = (badge.NOSE, 1, 24), (badge.TAIL, .75, 20)  # site, gain on the relief, segments round the rim
REACH = .05  # metres above the panel from which it is measured


def axes(site):
    """The viewer's right, the panel's up and its outward normal, in master metres."""
    up = Vector((0, *site.up)).normalized()
    normal = Vector((0, up.z, -up.y)) * (1 if site.centre[0] > 0 else -1)
    return up.cross(normal), up, normal


def seat(shell, site):
    """A smooth cushion over the panel, high enough that none of the panel shows through the disc."""
    right, up, normal = axes(site)
    grid = np.linspace(-site.radius, site.radius, 25)
    at = np.array([(a, b) for a in grid for b in grid if math.hypot(a, b) <= site.radius])
    above = Vector((0, *site.centre)) + normal * REACH
    height = np.array([REACH - shell.ray_cast(above + right * a + up * b, -normal)[3] for a, b in at.tolist()])

    def crown(a, b):
        return np.stack([np.ones_like(a), b, b * b, a * a], axis=-1)
    fit = np.linalg.lstsq(crown(*at.T), height, rcond=None)[0]
    off = height - crown(*at.T) @ fit
    print('EMBLEM seat', [round(float(v) * 1000, 2) for v in (off.min(), off.max())], 'mm')
    return lambda a, b: crown(a, b) @ fit + off.max()


def relief(k, n):
    """Vertices as (a, b, height) in radii and metres, and the faces of one disc."""
    verts, faces = [], []

    def ring(r, height):
        verts.extend((r * math.sin(i * math.tau / n), r * math.cos(i * math.tau / n), height * k) for i in range(n))

    ring(1, -.009)  # below the dips of the panel
    ring(.965, .0055)
    ring(art.RIM, .0025)
    verts.append((0, 0, .0025 * k))
    for i in range(n):
        j = (i + 1) % n
        faces += [(s + i, s + n + i, s + n + j, s + j) for s in (0, n)] + [(2 * n + i, 3 * n, 2 * n + j)]
    for index in range(art.FLAMES):
        rows = []
        for t in (0, .16, .42, .72, 1) if k == 1 else (0, .3, .7, 1):  # the texture draws the small one
            r, angle, half = art.flame(index, t)
            row = [(angle - half, .0035), (angle, .0035 + .004 * math.sin(math.pi * t ** .7)), (angle + half, .0035)]
            rows.append(range(len(verts), len(verts) + (3 if half else 1)))
            verts.extend((r * math.sin(x), r * math.cos(x), h * k) for x, h in (row if half else row[1:2]))
        for low, high in zip(rows, rows[1:]):
            for s in (0, 1):
                corners = [low[s], high[s], high[s + 1], low[s + 1]] if len(low) == len(high) else \
                    [low[0], high[s], high[s + 1]] if len(high) == 3 else [low[s], high[0], low[s + 1]]
                faces.append(tuple(corners))
    base = len(verts)
    for angle in np.arange(10) * math.tau / 10:
        verts.append((art.CORE * math.sin(angle), art.CORE * math.cos(angle), .003 * k))
    verts.append((0, 0, .009 * k))
    faces += [(base + i, base + 10, base + (i + 1) % 10) for i in range(10)]
    return verts, faces


def material():
    mat = make_materials({'solar_emblem': ((1, 1, 1), .45, .26, {'cull': False})})['solar_emblem']
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    texture = tree.nodes.new('ShaderNodeTexImage')
    texture.image = bpy.data.images.load(str(Path(art.__file__).with_name('emblem.png')))
    texture.image.pack()
    for socket in ('Base Color', 'Emission Color'):
        tree.links.new(texture.outputs['Color'], bsdf.inputs[socket])
    bsdf.inputs['Emission Strength'].default_value = .45  # lit enamel at night, below the lamps and the bloom
    return mat


def build(collection, body):
    """Both discs share one mesh, one 256 px texture and one draw."""
    shell = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices for p in body.data.polygons])
    points, polygons, uvs = [], [], []
    for site, gain, segments in DISCS:
        right, up, normal = axes(site)
        cushion = seat(shell, site)
        verts, faces = relief(gain, segments)
        base = len(points)
        for a, b, height in verts:
            x, y = a * site.radius, b * site.radius
            lift = float(cushion(np.float64(x), np.float64(y))) + height
            points.append(Vector((0, *site.centre)) + right * x + up * y + normal * lift)
            uvs.append((.5 + a * (.5 - 1 / art.SIZE), .5 + b * (.5 - 1 / art.SIZE)))
        polygons += [tuple(base + i for i in face[::-1]) for face in faces]
    mesh = bpy.data.meshes.new('solar_emblem')
    mesh.from_pydata(points, [], polygons)
    layer = mesh.uv_layers.new(name='UVMap')
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.materials.append(material())  # faceted: smooth shading lets the low LOD's simplifier flatten the relief
    collection.objects.link(bpy.data.objects.new('solar_emblem', mesh))
    print('EMBLEM', sum(len(p.vertices) - 2 for p in mesh.polygons), 'triangles')
