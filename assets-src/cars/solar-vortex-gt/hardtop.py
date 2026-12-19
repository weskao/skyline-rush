"""Separate the painted roof and rear clamshell, preserving the scan's UVs and shared edges, and build the
cockpit they open onto (cockpit.py)."""
import bmesh
import bpy
from mathutils import Matrix, Vector

import cockpit
from roadster_geom import node, to_blender


def panel(body, collection, name, limits, hinge):
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    faces = list(mesh.faces)
    for direction, offset in limits:
        normal = Vector(direction)
        origin = normal * (offset / normal.length_squared)
        normal.normalize()
        # Limit each successive bisect to the remaining patch.
        edges = {e for f in faces for e in f.edges}
        vertices = {v for e in edges for v in e.verts}
        result = bmesh.ops.bisect_plane(mesh, geom=faces + list(edges) + list(vertices),
                                        plane_co=origin, plane_no=normal, dist=.000001)
        faces = [f for f in result['geom'] if isinstance(f, bmesh.types.BMFace)
                 and (f.calc_center_median() - origin).dot(normal) > 0]
    assert faces
    for f in mesh.faces:
        f.select_set(False)
    for f in faces:
        f.select_set(True)
    mesh.to_mesh(body.data)
    mesh.free()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_mode(type='FACE')
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    leaf = next(o for o in bpy.context.selected_objects if o != body)
    leaf.name = name + '_paint'
    leaf.data.transform(Matrix.Translation(-Vector(to_blender(hinge))))
    leaf.parent = node(name, collection, pos=hinge)
    # A thin dark return and headliner show when the panel is raised.
    edge = leaf.modifiers.new('Headliner', 'SOLIDIFY')
    edge.thickness = .014
    edge.use_rim_only = name == 'solar_deck'
    leaf.data.materials.append(bpy.data.materials['solar_interior'])
    edge.material_offset = edge.material_offset_rim = len(leaf.data.materials) - 1
    bpy.context.view_layer.objects.active = leaf
    bpy.ops.object.modifier_apply(modifier=edge.name)


def build(body, collection, mats):
    roof = [((0, 0, 1), 1.267), ((0, -1, 0), -.20), ((0, 1, 0), -.414)]
    panel(body, collection, 'solar_roof', roof, (0, 1.29, .1))
    # Carry the entire aft pocket, tapering inside the two fixed wing pylons.
    deck = [((0, 0, 1), .985), ((0, -1, 0), .46), ((0, 1, 0), -1.99),
            ((1, 0, 0), -.65), ((-1, 0, 0), -.65), ((1, 1, 0), -2.24), ((-1, 1, 0), -2.24)]
    panel(body, collection, 'solar_deck', deck, (0, 1.095, 1.99))
    cockpit.build(collection)
