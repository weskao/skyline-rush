"""Restore the raised hollow upper exhaust ports in the editable R2 review model."""
from math import cos, pi, sin

import bpy
from mathutils import Vector

from roadster_geom import cylinder, part

SEGMENTS = 32
RADIUS = .055


def shape_review_ports(collection):
    """Bore the fascia and fit a bronze collar on each original pivot."""
    objects = collection.all_objects
    diffuser = objects['diffuser']
    ports = [objects[f'nozzle_rear_{index:02d}'] for index in range(1, 5)]
    bpy.context.view_layer.update()
    to_diffuser = diffuser.matrix_world.inverted()
    cutters = []
    collars = []
    for pivot in ports:
        frame = to_diffuser @ pivot.matrix_world
        inward = frame.to_3x3() @ Vector((0, 1, 0))
        origin = frame @ Vector((.065, -1, 0))
        hit, surface, surface_normal, _ = diffuser.ray_cast(origin, inward)
        if not hit:
            raise ValueError(f'No carbon fascia next to {pivot.name}')
        mouth = -(frame.inverted() @ surface).y
        cutters.append(part('Review port cutter', collection, *cylinder(
            (0, 0, mouth + .015), (0, 0, mouth - .20), RADIUS, RADIUS, SEGMENTS,
        ), diffuser.data.materials[0], pivot))
        profile = ((.0552, -.060), (.0552, -.002), (.0598, .004), (.0598, .020),
                   (.0578, .053), (.0550, .060), (.0510, .062), (.0475, .060),
                   (.0430, .050), (.0420, .038), (.0420, -.060))
        vertices = [(radius * cos(2 * pi * i / SEGMENTS), radius * sin(2 * pi * i / SEGMENTS), mouth + depth)
                    for radius, depth in profile for i in range(SEGMENTS)]
        faces = [(ring * SEGMENTS + i, ring * SEGMENTS + (i + 1) % SEGMENTS,
                  ((ring + 1) % len(profile)) * SEGMENTS + (i + 1) % SEGMENTS,
                  ((ring + 1) % len(profile)) * SEGMENTS + i)
                 for ring in range(len(profile)) for i in range(SEGMENTS)]
        collars.append((pivot, vertices, faces))

    fascia_normal = surface_normal.copy()
    bpy.context.view_layer.update()
    for cutter in cutters:
        modifier = diffuser.modifiers.new('Review port bore', 'BOOLEAN')
        modifier.operation, modifier.solver, modifier.object = 'DIFFERENCE', 'EXACT', cutter
        with bpy.context.temp_override(object=diffuser, active_object=diffuser):
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        mesh = cutter.data
        bpy.data.objects.remove(cutter, do_unlink=True)
        bpy.data.meshes.remove(mesh)

    # Keep interpolated bore-wall normals from warping the flat carbon face.
    for polygon in diffuser.data.polygons:
        if polygon.normal.dot(fascia_normal) > .999 and abs((polygon.center - surface).dot(fascia_normal)) < 1e-5:
            polygon.use_smooth = False

    for pivot, vertices, faces in collars:
        tube_name = f'{pivot.name}_tube'
        material = objects[tube_name].data.materials[0]
        for name in (tube_name, f'{pivot.name}_core'):
            obj = objects[name]
            mesh = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if not mesh.users:
                bpy.data.meshes.remove(mesh)
        part(tube_name, collection, vertices, faces, material, pivot)
