"""Separate the painted roof and rear clamshell, preserving the scan's UVs and shared edges."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from roadster_geom import cylinder, extrude, loft, merge, node, part, to_blender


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

    def pad(x, y, z, w, h, d, tilt=0):
        return extrude([(x - w / 2, y + a, z + b + tilt * a)
                        for a, b in ((0, 0), (0, d), (h, d), (h, 0))], (w, 0, 0))

    trim = [pad(0, .32, -.8, 1.72, .055, 1.45), pad(0, .35, .6, 1.40, .79, .05),
            pad(0, .37, -.6, .23, .25, 1.15), pad(0, .68, -.84, 1.58, .21, .31, -.14),
            pad(0, .87, -.66, .32, .16, .053, -.2)]
    piping = []
    for side in (-1, 1):
        x = side * .403
        trim += [pad(x, .415, -.16, .46, .12, .54), pad(x, .465, .295, .446, .48, .11, .19),
                 pad(x, .93, .385, .25, .165, .108, .18), pad(side * .86, .34, -.75, .16, .064, 1.08)]
        for sign in (-1, 1):
            trim += [pad(x + sign * .202, .49, .234, .077, .384, .12, .22),
                     pad(x + sign * .204, .485, -.15, .073, .108, .47)]
            piping.append(cylinder((x + sign * .159, .54, .233), (x + sign * .159, .88, .31), .007, .007, 8))
        piping.append(pad(x, .982, .386, .105, .022, .009, .18))
    # Three-spoke steering wheel, tipped toward the driver.
    rim = []
    for i in range(32):
        a = i * math.tau / 32
        rim.append([(-.4 + (.152 + .017 * math.cos(b)) * math.cos(a), .814 + (.147 + .017 * math.cos(b)) * math.sin(a),
                     -.402 - .05 * math.sin(a) + .017 * math.sin(b)) for b in [j * math.tau / 8 for j in range(8)]])
    hub = (-.4, .814, -.402)
    trim += [cylinder((-.4, .84, -.6), hub, .05, .059, 16)]
    trim += [cylinder(hub, rim[i][0], .024, .016, 8) for i in (0, 16, 24)]
    cabin = part('solar_cockpit', collection, *merge(*trim), bpy.data.materials['solar_interior'])
    bevel = cabin.modifiers.new('Seat bolsters', 'BEVEL')
    bevel.width, bevel.segments, bevel.use_clamp_overlap = .019, 1, True
    bpy.context.view_layer.objects.active = cabin
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    part('solar_piping', collection, *merge(*piping), mats['solar_stitch'])
    part('solar_wheel', collection, *loft(rim + [rim[0]], False), mats['solar_trim'])
