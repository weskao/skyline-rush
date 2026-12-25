"""The car's own raised emblem on the panels badge.py clears: a fire vortex on a raised medallion.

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

DISCS = (badge.NOSE, 1, 24), (badge.TAIL, .75, 24)  # site, gain on the relief, segments round the rim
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
    """Disc-radius plan coordinates and metres of height: a bevelled rim round a raised medallion. The normal map
    lifts the flames off it."""
    rings = (1, -.009), (.965, .0055 * k), (art.RIM, .0025 * k), (.82, .006 * k)  # the first lies below the panel's dips
    verts = [(r * math.sin(i * math.tau / n), r * math.cos(i * math.tau / n), h) for r, h in rings for i in range(n)]
    verts.append((0, 0, .007 * k))
    faces = [(s + i, s + n + i, s + n + (i + 1) % n, s + (i + 1) % n) for s in (0, n, 2 * n) for i in range(n)]
    faces += [(3 * n + i, 4 * n, 3 * n + (i + 1) % n) for i in range(n)]
    return verts, faces


def material():
    mat = make_materials({'solar_emblem': ((1, 1, 1), .45, .26, {'cull': False})})['solar_emblem']
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    texture, bumps = (tree.nodes.new('ShaderNodeTexImage') for _ in range(2))
    for image, name in ((texture, 'emblem.png'), (bumps, 'emblem-normal.png')):
        image.image = bpy.data.images.load(str(Path(art.__file__).with_name(name)))
        image.image.pack()
    for socket in ('Base Color', 'Emission Color'):
        tree.links.new(texture.outputs['Color'], bsdf.inputs[socket])
    bumps.image.colorspace_settings.name = 'Non-Color'
    normal = tree.nodes.new('ShaderNodeNormalMap')
    tree.links.new(bumps.outputs['Color'], normal.inputs['Color'])
    tree.links.new(normal.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Emission Strength'].default_value = .45  # lit enamel at night, below the lamps and the bloom
    return mat


def build(collection, body):
    """Both discs share one mesh, one pair of 256 px textures and one draw."""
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
