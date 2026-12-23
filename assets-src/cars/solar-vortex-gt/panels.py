"""Clean panels that share the shell's mesh, material and paint. Master metres: x lateral, y forward, z up."""
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import atlas


def smooth(points, count=400):
    """Catmull-Rom through plan points, resampled by arc length. Returns (length, table of s, x, y)."""
    p = np.array(points, 'd')
    p = np.vstack((2 * p[0] - p[1], p, 2 * p[-1] - p[-2]))
    t = np.linspace(0, 1, 40, endpoint=False)[:, None]
    run = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
           for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]
    run = np.vstack((*run, p[-2]))
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(run, axis=0), axis=1))]
    at = np.linspace(0, s[-1], count)
    return s[-1], np.c_[at, np.interp(at, s, run[:, 0]), np.interp(at, s, run[:, 1])]


class Panels:
    """Collects one side's sheets, then mirrors them into the shell."""

    def __init__(self, swatch, rows=atlas.CARD_ROWS):
        self.swatch, self.rows = swatch, rows
        self.verts, self.faces, self.uvs = [], [], []

    def sheet(self, rows, paint, toward, uv=None):
        """A grid of points. `paint` names a swatch, or picks one from (row, column). `toward` orients the face."""
        rows = [[Vector(p) for p in row] for row in rows]
        quads, total = [], Vector()
        for i, (a, b) in enumerate(zip(rows, rows[1:])):
            for j in range(len(a) - 1):
                normal = (a[j + 1] - b[j]).cross(b[j + 1] - a[j])
                if normal.length > 1e-7:
                    quads.append((i, j))
                    total += normal
        flip = total.dot(Vector(toward)) < 0
        start, wide = len(self.verts), len(rows[0])
        self.verts += [p for row in rows for p in row]
        for i, j in quads:
            corners = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            corners = corners[::-1] if flip else corners
            name = paint(i, j) if callable(paint) else paint
            face = [start + r * wide + c for r, c in corners]
            coords = [uv(i, j, r - i, c - j) if uv else self.swatch(*self.rows[name]) for r, c in corners]
            keep = [k for k in range(4) if (self.verts[face[k]] - self.verts[face[k - 1]]).length > 1e-5]
            if len(keep) > 2:
                self.faces.append([face[k] for k in keep])
                self.uvs += [coords[k] for k in keep]

    def mesh(self, name, material, angle=38):
        """Both sides as one object."""
        verts, faces, uvs = list(self.verts), list(self.faces), list(self.uvs)
        at = 0
        for face in self.faces:  # the other side, with its winding turned back out
            faces.append([len(self.verts) + i for i in reversed(face)])
            uvs += self.uvs[at:at + len(face)][::-1]
            at += len(face)
        verts += [Vector((-p.x, p.y, p.z)) for p in self.verts]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(uvs, 'f').ravel())
        tidy = bmesh.new()
        tidy.from_mesh(mesh)
        bmesh.ops.delete(tidy, geom=[v for v in tidy.verts if not v.link_faces], context='VERTS')
        bmesh.ops.remove_doubles(tidy, verts=tidy.verts, dist=2e-5)
        tidy.to_mesh(mesh)
        tidy.free()
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        mesh.set_sharp_from_angle(angle=np.radians(angle))
        mesh.materials.append(material)
        return bpy.data.objects.new(name, mesh)

    def place(self, name, collection, material):
        """A part with a material of its own needs no paint coordinates."""
        extra = self.mesh(name, material)
        extra.data.uv_layers.remove(extra.data.uv_layers[0])
        collection.objects.link(extra)

    def join(self, body):
        extra = self.mesh('front', body.active_material)
        extra.data.uv_layers[0].name = body.data.uv_layers.active.name
        body.users_collection[0].objects.link(extra)
        bpy.ops.object.select_all(action='DESELECT')
        extra.select_set(True)
        body.select_set(True)
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.join()


def carve(body, tools, swatch, paint='gloss'):
    """Cut closed tools out of the shell. The faces they leave behind take one swatch."""
    mesh = bpy.data.meshes.new('cut')
    verts, faces = [], []
    for points, polygons in tools:
        faces += [[len(verts) + i for i in f] for f in polygons]
        verts += [tuple(p) for p in points]
    mesh.from_pydata(verts, [], faces)
    tidy = bmesh.new()
    tidy.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(tidy, faces=tidy.faces)
    tidy.to_mesh(mesh)
    tidy.free()
    marker = bpy.data.materials.new('cut')
    mesh.materials.append(marker)
    tool = bpy.data.objects.new('cut', mesh)
    body.users_collection[0].objects.link(tool)
    body.data.materials.append(marker)
    slot = len(body.data.materials) - 1
    cut = body.modifiers.new('Front', 'BOOLEAN')
    cut.object, cut.solver, cut.material_mode = tool, 'EXACT', 'TRANSFER'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=cut.name)
    bpy.data.objects.remove(tool, do_unlink=True)
    layer = body.data.uv_layers.active.data
    flat = swatch(*atlas.CARD_ROWS[paint])
    for polygon in body.data.polygons:
        if polygon.material_index == slot:
            polygon.material_index = 0
            for loop in polygon.loop_indices:
                layer[loop].uv = flat
    body.data.materials.pop(index=slot)
    bpy.data.materials.remove(marker)


def punch(body, outline, reach=.075):
    """Open the shell inside a ring of (point, normal), on both sides. The scan is not watertight, so no boolean here."""
    side = [[Vector((x * p.x, p.y, p.z)) + Vector((x * n.x, n.y, n.z)) * h for h in (-reach, reach) for p, n in outline]
            for x in (1, -1)]
    count = len(outline)
    mesh = body.data
    first = len(mesh.polygons)
    wall = bpy.data.meshes.new('outline')
    wall.from_pydata([p for points in side for p in points], [],
                     [[k + i, k + (i + 1) % count, k + count + (i + 1) % count, k + count + i]
                      for k in (0, 2 * count) for i in range(count)])
    marker = bpy.data.materials.new('outline')
    wall.materials.append(marker)
    tool = bpy.data.objects.new('outline', wall)
    body.users_collection[0].objects.link(tool)
    bpy.ops.object.select_all(action='DESELECT')
    tool.select_set(True)
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    for data in (mesh.polygons, mesh.edges, mesh.vertices):
        data.foreach_set('select', np.zeros(len(data), bool))
    for polygon in mesh.polygons[first:]:
        polygon.select = True
    slot = next(i for i, m in enumerate(mesh.materials) if m == marker)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.mesh.intersect(mode='SELECT_UNSELECT', separate_mode='NONE', solver='EXACT')
    edit = bmesh.from_edit_mesh(mesh)
    middle = sum((p for p, _ in outline), Vector()) / count
    normal = sum((n for _, n in outline), Vector()).normalized()
    a = normal.orthogonal().normalized()
    b = normal.cross(a)
    ring = [((p - middle).dot(a), (p - middle).dot(b)) for p, _ in outline]

    def inside(p):
        p = Vector((abs(p.x), p.y, p.z)) - middle
        if abs(p.dot(normal)) > reach:
            return False
        x, y = p.dot(a), p.dot(b)
        return sum((y0 > y) != (y1 > y) and x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)
                   for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1])) % 2 == 1

    gone = [f for f in edit.faces if f.material_index == slot or inside(f.calc_center_median())]
    bmesh.ops.delete(edit, geom=gone, context='FACES')
    bmesh.update_edit_mesh(mesh)
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh.materials.pop(index=slot)
    bpy.data.materials.remove(marker)


def prune(body, others, box):
    """Drop shell faces in `box` that no outside view reaches."""
    verts, faces = [], []
    for other in (body, *others):
        faces += [[len(verts) + i for i in f.vertices] for f in other.data.polygons]
        verts += [v.co.copy() for v in other.data.vertices]
    seen = atlas.sight(BVHTree.FromPolygons(verts, faces), .003)
    edit = bmesh.new()
    edit.from_mesh(body.data)
    gone = [f for f in edit.faces if box(f.calc_center_median()) and not seen(f)]
    bmesh.ops.delete(edit, geom=gone, context='FACES')
    edit.to_mesh(body.data)
    edit.free()
