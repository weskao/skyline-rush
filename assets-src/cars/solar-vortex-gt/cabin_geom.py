"""UV-aware mesh assembly for the Solar Vortex GT cockpit (cockpit.py, cabin_seat.py, cabin_controls.py).

Every face names an atlas region of cabin-atlas.json. Pattern regions (carbon, fabric, floor) tile at a fixed
texel density, snapped to the pattern period so neighbouring cells continue the weave; every other region is
fitted to the face, or given explicit fractions (labels, so text reads upright from the driver's side).
Coordinates are game space (x lateral, y up, -z forward); to_blender converts them. No layered faces: detail
is a separate cell of the same surface (3d-asset-pipeline item 35)."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

from roadster_geom import to_blender

HERE = Path(__file__).resolve().parent
ATLAS = json.loads((HERE / 'cabin-atlas.json').read_text())
SIZE, INSET = ATLAS['size'], 4
# Texels per metre of the tiling regions: carbon tows ~5 mm, quilt diamonds ~36 mm, floor studs ~32 mm.
DENSITY = {'carbon': 1500, 'pad': 1000, 'quilt': 1000, 'alcantara': 1500, 'perforated': 1500, 'floor': 500}


def rect_uv(region, fu, fv):
    """Fractions inside a region (fu right, fv up) to a Blender UV (origin bottom-left)."""
    x, y, w, h = ATLAS['rects'][region]
    px = x + INSET + fu * (w - 2 * INSET)
    py = y + INSET + (1 - fv) * (h - 2 * INSET)
    return px / SIZE, 1 - py / SIZE


def _basis(points):
    a, b, c = (Vector(p) for p in points[:3])
    n = (b - a).cross(c - a)
    if n.length < 1e-12 and len(points) > 3:
        n = (c - a).cross(Vector(points[3]) - a)
    n.normalize()
    up = Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((0, 0, -1))
    s = up.cross(n).normalized()
    return s, n.cross(s)


def _auto_uv(points, region):
    s, t = _basis(points)
    co = [(Vector(p).dot(s), Vector(p).dot(t)) for p in points]
    lo = [min(c[i] for c in co) for i in (0, 1)]
    hi = [max(c[i] for c in co) for i in (0, 1)]
    if region in DENSITY:
        x, y, w, h = ATLAS['rects'][region]
        period = [(w - 2 * INSET) / DENSITY[region], (h - 2 * INSET) / DENSITY[region]]
        origin, scale = [], []
        for i in (0, 1):
            snapped = math.floor(lo[i] / period[i] + 1e-6) * period[i]
            fits = hi[i] <= snapped + period[i] + 1e-6
            origin.append(snapped if fits else lo[i])
            scale.append(period[i] if fits else hi[i] - lo[i])
        return [rect_uv(region, (c[0] - origin[0]) / scale[0], (c[1] - origin[1]) / scale[1]) for c in co]
    span = [max(hi[i] - lo[i], 1e-9) for i in (0, 1)]
    return [rect_uv(region, (c[0] - lo[0]) / span[0], (c[1] - lo[1]) / span[1]) for c in co]


class Mesh:
    """Faces with their own corners (flat shading unless smooth), each carrying an atlas region."""

    def __init__(self):
        self.verts, self.faces = [], []

    def face(self, points, region, fracs=None, smooth=False):
        base = len(self.verts)
        self.verts += [tuple(p) for p in points]
        uv = [rect_uv(region, *f) for f in fracs] if fracs else _auto_uv(points, region)
        self.faces.append((tuple(range(base, base + len(points))), uv, smooth))

    def panel(self, origin, u, v, region, fracs=((0, 0), (1, 0), (1, 1), (0, 1))):
        """A label face: origin is the bottom-left seen from the reader, u points right, v up."""
        o, u, v = Vector(origin), Vector(u), Vector(v)
        self.face([o, o + u, o + u + v, o + v], region, fracs)

    def box(self, lo, hi, region, skip=()):
        """Axis-aligned box; region is a name or a dict per side (+x -x +y -y +z -z)."""
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        sides = {
            '+x': [(x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0)],
            '-x': [(x0, y0, z1), (x0, y0, z0), (x0, y1, z0), (x0, y1, z1)],
            '+y': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)],
            '-y': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
            '+z': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
            '-z': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
        }
        for side, pts in sides.items():
            if side not in skip:
                self.face(pts, region if isinstance(region, str) else region.get(side, region['*']))

    def sheet(self, at, s_cuts, t_cuts, region, keep=lambda s, t: True):
        """A single surface over the (s, t) grid; at(s, t) gives the point. region and keep take a cell centre."""
        for t0, t1 in zip(t_cuts, t_cuts[1:]):
            for s0, s1 in zip(s_cuts, s_cuts[1:]):
                sm, tm = (s0 + s1) / 2, (t0 + t1) / 2
                if keep(sm, tm):
                    name = region if isinstance(region, str) else region(sm, tm)
                    self.face([at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)], name)

    def slab(self, at, back, s_cuts, t_cuts, region, rim, keep=lambda s, t: True):
        """A sheet with thickness shown only at its open edges (outline and holes): a padded panel on a shell."""
        self.sheet(at, s_cuts, t_cuts, region, keep)
        mid = lambda cuts, i: (cuts[i] + cuts[i + 1]) / 2
        cols, rows = len(s_cuts) - 1, len(t_cuts) - 1
        kept = {(i, j) for i in range(cols) for j in range(rows) if keep(mid(s_cuts, i), mid(t_cuts, j))}
        for i, j in kept:
            s0, s1, t0, t1 = s_cuts[i], s_cuts[i + 1], t_cuts[j], t_cuts[j + 1]
            for (di, dj), (a, b) in (((0, -1), ((s0, t0), (s1, t0))), ((0, 1), ((s1, t1), (s0, t1))),
                                     ((-1, 0), ((s0, t1), (s0, t0))), ((1, 0), ((s1, t0), (s1, t1)))):
                if (i + di, j + dj) not in kept:
                    self.face([at(*a), at(*b), back(*b), back(*a)], rim)

    def prism(self, centre, axis, radius, length, sides, region, cap=None, phase=0.0, smooth=True, back=True):
        """An n-sided prism standing on centre along axis (bolt heads, bars, tubes); back=False leaves out the
        base cap that sits against a surface."""
        c, a = Vector(centre), Vector(axis).normalized()
        e1 = (Vector((0, 1, 0)) if abs(a.y) < .9 else Vector((1, 0, 0))).cross(a).normalized()
        e2 = a.cross(e1)
        ring = [e1 * math.cos(phase + 2 * math.pi * i / sides) + e2 * math.sin(phase + 2 * math.pi * i / sides)
                for i in range(sides)]
        lo = [c + d * radius for d in ring]
        hi = [p + a * length for p in lo]
        for i in range(sides):
            j = (i + 1) % sides
            self.face([lo[i], lo[j], hi[j], hi[i]], region, smooth=smooth)
        if back:
            self.face(list(reversed(lo)), cap or region)
        self.face(hi, cap or region)

    def ribbon(self, points, across, width, region, period=.30):
        """A flat strap along a polyline; across gives each point's width direction (webbing, straps)."""
        edges = [(Vector(p) - Vector(d).normalized() * width / 2, Vector(p) + Vector(d).normalized() * width / 2)
                 for p, d in zip(points, across)]
        for (a0, a1), (b0, b1) in zip(edges, edges[1:]):
            run = min(1.0, ((a0 + a1) / 2 - (b0 + b1) / 2).length / period)
            self.face([a0, a1, b1, b0], region, ((0, 0), (1, 0), (1, run), (0, run)))

    def tris(self):
        return sum(len(f) - 2 for f, _, _ in self.faces)


def to_object(name, mesh, material, collection, parent=None, pos=(0, 0, 0), data=None):
    """Mesh object at game-space pos with mesh in local game coordinates; data reuses another object's mesh."""
    if data is None:
        data = bpy.data.meshes.new(name)
        data.from_pydata([to_blender(v) for v in mesh.verts], [], [f for f, _, _ in mesh.faces])
        count = len(data.polygons)
        data.validate()
        assert len(data.polygons) == count, f'{name}: degenerate faces'
        layer = data.uv_layers.new(name='UVMap')
        for poly, (_, uv, smooth) in zip(data.polygons, mesh.faces):
            poly.use_smooth = smooth
            for loop, co in zip(poly.loop_indices, uv):
                layer.data[loop].uv = co
        data.materials.append(material)
    ob = bpy.data.objects.new(name, data)
    collection.objects.link(ob)
    ob.location = to_blender(pos)
    if parent is not None:
        ob.parent = parent
        ob.matrix_parent_inverse.identity()
    return ob


def cabin_material():
    """solar_cabin: base colour + emission from the packed atlas (cabin_atlas.py), double-sided."""
    if 'solar_cabin' in bpy.data.materials:
        return bpy.data.materials['solar_cabin']
    mat = bpy.data.materials.new('solar_cabin')
    mat.use_nodes = True
    mat.use_backface_culling = False
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Roughness'].default_value = .62
    for file, socket in (('cabin-atlas.png', 'Base Color'), ('cabin-emission.png', 'Emission Color')):
        image = bpy.data.images.load(str(HERE / file))
        image.pack()
        texture = tree.nodes.new('ShaderNodeTexImage')
        texture.image = image
        tree.links.new(texture.outputs['Color'], bsdf.inputs[socket])
    bsdf.inputs['Emission Strength'].default_value = 1.0
    return mat
