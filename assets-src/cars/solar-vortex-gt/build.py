"""Rebuild the Solar Vortex GT from its untouched packed scan. Run from the repository root."""
import math
import subprocess
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'roadster2/build')]
from roadster_geom import cylinder, loft, merge, node, part
from roadster_materials import make_materials
from roadster_parts import LIFT_PORTS, WING_POS
import atlas
import badge
import livery

WORK = Path('.artifacts/solar').resolve()
WORK.mkdir(exist_ok=True, parents=True)
AUX = (-.53, -.40, .40, .53)
HUBS = {'f': (.945, .395, -1.335), 'r': (.965, .407, 1.525)}


def reduce_scan(scan):
    mesh = scan.data
    points = np.empty(len(mesh.vertices) * 3, 'f')
    mesh.vertices.foreach_get('co', points)
    points.tofile(WORK / 'positions')
    faces = np.empty(len(mesh.loops), 'i')
    mesh.loops.foreach_get('vertex_index', faces)
    faces.tofile(WORK / 'faces')
    subprocess.run(['node', HERE / 'reduce.mjs', WORK], check=True)
    indices = np.fromfile(WORK / 'reduced', 'i')
    used, inverse = np.unique(indices, return_inverse=True)
    reduced = bpy.data.meshes.new('shell')
    reduced.from_pydata(points.reshape(-1, 3)[used].tolist(), [], inverse.reshape(-1, 3).tolist())
    body = bpy.data.objects.new('body', reduced)
    bpy.context.scene.collection.objects.link(body)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=.000001)
    edit = bmesh.from_edit_mesh(reduced)
    for site in badge.SITES:
        badge.clear(edit, site, points.reshape(-1, 3) * badge.SCAN)
    bmesh.update_edit_mesh(reduced)
    # The mirror keeps the negative scan half after the axis conversion. Spend the atlas on that flank.
    bpy.ops.mesh.select_all(action='DESELECT')
    edit = bmesh.from_edit_mesh(reduced)
    for face in edit.faces:
        if any(v.co.x <= 0 for v in face.verts):
            face.select_set(True)
    bmesh.update_edit_mesh(reduced)
    atlas.unwrap(reduced, badge.SCAN)
    bpy.ops.object.mode_set(mode='OBJECT')
    return body


def bake(scan, body):
    # Reproject diffuse only. Illumination and clearcoat come from the active track and paint.
    tree = scan.active_material.node_tree
    color = next(n for n in tree.nodes if n.type == 'TEX_IMAGE' and n.image.name.endswith('_basecolor'))
    emit = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(color.outputs[0], emit.inputs[0])
    tree.links.new(emit.outputs[0], next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
    paint = make_materials({'solar_paint': ((1, 1, 1), .56, .19, {'coat': .36, 'coat_rough': .22})})['solar_paint']
    body.data.materials.append(paint)
    target = paint.node_tree
    tex = target.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.new('Solar livery', 2048, 2048, alpha=False)
    target.nodes.active = tex
    scan.select_set(True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.002,
                        max_ray_distance=.006, margin=4, margin_type='EXTEND')
    bpy.data.objects.remove(scan, do_unlink=True)
    livery.measure(paint, tex.image, WORK)
    target.links.new(tex.outputs[0], next(n for n in target.nodes if n.type == 'BSDF_PRINCIPLED').inputs[0])
    body.data.transform(Matrix.Diagonal((-5, -5, 5, 1)))
    body.data.polygons.foreach_set('use_smooth', [True] * len(body.data.polygons))
    body.data.set_sharp_from_angle(angle=math.radians(42))
    tex.image.pack()
    bpy.data.libraries.write(str(WORK / 'shell.blend'), {scene})


def cut_wells(body, collection, material):
    # Four blind cuts leave a solid, dark liner behind the rolling tires.
    wells = []
    for _, radius, z in HUBS.values():
        for side in (-1, 1):
            r = radius + .028
            wells.append(cylinder((side * .72, radius, z), (side * 1.4, radius, z), r, r, 64))
    for x in AUX:
        wells.append(cylinder((x, .33, 2.14), (x, .33, 2.6), .054, .054, 32))
    tool = part('well_tool', collection, *merge(*wells), material)
    body.data.materials.append(material)
    cut = body.modifiers.new('Wheel wells', 'BOOLEAN')
    cut.object = tool
    cut.solver = 'EXACT'
    cut.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=cut.name)
    bpy.data.objects.remove(tool, do_unlink=True)
    # Keep body a single Mesh for the Garage leaf partition and the flare shader.
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='MATERIAL')
    bpy.ops.object.mode_set(mode='OBJECT')
    liner = next(o for o in collection.all_objects if o.active_material == material)
    liner.name = 'well_liners'
    shell = next(o for o in collection.all_objects if o != liner)
    shell.name = 'body'
    shell.data.validate()  # Boolean intersections can leave duplicate triangles.
    shell.data.update()
    return shell


def exhaust(collection, mats):
    fans = node('lift_fans', collection)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        pivot = node(f'thruster_{i:02}', collection, pos=(x, .115, z))
        part(f'jet_{i}', collection, *cylinder((0, 0, 0), (0, .06, 0), .06, .065, 16), mats['solar_nozzle'], pivot)
        pivot = node(f'lift_fan_{i:02}', collection, pos=(x, .11, z), parent=fans)
        part(f'fan_{i}', collection, *cylinder((0, 0, 0), (0, .01, 0), .05, .05, 16), mats['solar_fan'], pivot)
    rings = [[(r * math.sin(j * math.pi / 12), r * math.cos(j * math.pi / 12), z) for j in range(24)]
             for r, z in ((.069, -.13), (.069, -.006), (.063, 0), (.055, 0), (.055, -.03))]
    for i, x in enumerate((-.213, -.071, .071, .213), 1):
        pivot = node(f'nozzle_rear_{i:02}', collection, pos=(x, .336, 2.50))
        part(f'pipe_{i}', collection, *loft(rings, False), mats['solar_nozzle'], pivot)
        part(f'throat_{i}', collection, *cylinder((0, 0, -.04), (0, 0, -.02), .056, .056, 24), mats['solar_trim'], pivot)

    rings = [[(r * math.sin(j * math.tau / 24), r * math.cos(j * math.tau / 24), z) for j in range(24)]
             for r, z in ((.061, -.22), (.061, -.007), (.056, 0), (.050, 0), (.048, -.007), (.048, -.104))]
    for i, x in enumerate(AUX, 1):
        pivot = node(f'nozzle_aux_{i:02}', collection, pos=(x, .33, 2.416))
        part(f'aux_pipe_{i}', collection, *loft(rings, False), mats['solar_nozzle'], pivot)
        part(f'aux_throat_{i}', collection, *cylinder((0, 0, -.11), (0, 0, -.10), .05, .05, 24), mats['solar_trim'], pivot)


def assemble():
    import bonnet, emblem, glazing, hardware, hardtop, lamps, panels, surface
    bpy.ops.wm.open_mainfile(filepath=str(WORK / 'shell.blend'))
    scene = bpy.context.scene
    body = scene.objects['body']
    collection = scene.collection
    swatch = atlas.take_card(body)
    livery.paint(body.active_material, WORK)
    mats = make_materials({
        'solar_trim': ((.008, .009, .012), .12, .54, {}),
        'solar_nozzle': ((.26, .24, .22), .89, .27, {}),
        'solar_fan': ((.18, .24, .28), .7, .46, {}),
        'solar_lamp': ((1, 1, 1), 0, .3, {'emit': (1, 1, 1), 'emit_strength': .35}),
        'solar_lens': ((.02, .022, .026), 0, .05, {'coat': 1, 'coat_rough': .03, 'alpha': .1}),
    })
    # Remove the scanned aerial and blend its foot into the sloping rear deck.
    for vertex in body.data.vertices:
        v = vertex.co
        if abs(v.x) < .06 and -.87 < v.y < -.70:
            v.z = min(v.z, 1.353 + .22 * (v.y + .72))
        # Smooth the raised scan ridges where the leading glass edge sweeps past the A pillar.
        if .665 < v.x < .835 and 1.054 < v.z < 1.29 and .14 < v.y < .68:
            t = min(1, (v.x - .665) / .038, (v.z - 1.054) / .032, (1.29 - v.z) / .035)
            v.x += t * (1.389 - .555 * v.z - v.x)
        # Ease the deep return at the scoop so the scissor door clears the rear haunch.
        if .84 < v.x and .32 < -v.y < .84 and .37 < v.z < .94:
            weight = min(1, (-v.y - .32) / .092, (.84 + v.y) / .154, (v.z - .37) / .1, (.94 - v.z) / .075)
            v.x += weight * (1.028 - .105 * v.y - v.x)
    # Keep the supplied flank and its livery identical on both sides, including the mirrors.
    mirror = body.modifiers.new('Symmetric body', 'MIRROR')
    mirror.use_bisect_axis[0] = True
    mirror.merge_threshold = .00001
    mirror.offset_u = .00002  # A UV seam on the centreline: the low LOD then never collapses paint across the fold.
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=mirror.name)
    surface.fair_shell(body)
    socket = lamps.cut(body)
    body = cut_wells(body, collection, mats['solar_trim'])
    glazing.build(body, collection)
    lamps.build(body, collection, swatch, socket, mats)
    bonnet.build(body, swatch)
    hardware.build(collection, body, HUBS)
    hardtop.build(body, collection, mats)
    panels.prune(body, [scene.objects['well_liners']], lambda p: p.z < .6 and (p.y > 1.7 or p.y < -1.2))
    glazing.vents(collection)
    exhaust(collection, mats)
    emblem.build(collection, body)
    # The scan carries its own fixed GT aerofoil. Leave the adaptive wing pivots unloaded.
    wing = node('wing', collection, pos=WING_POS)
    blade = node('wing_blade', collection, parent=wing)
    for side in ('l', 'r'):
        node('wing_tip_' + side, collection, parent=blade)
    node('wing_rams', collection, parent=wing)
    for name in ('solar_glass', 'solar_lens'):
        bpy.data.materials[name].surface_render_method = 'BLENDED'  # dithered glass sparkles white in the viewport
    # A packed image keeps the absolute path it was loaded from. Blank the whole buffer, or the old tail stays behind.
    for image in bpy.data.images:
        if image.filepath:
            relative = '//' + Path(image.filepath).name
            for slot in (image, *image.packed_files):
                slot.filepath = ' ' * 1000
                slot.filepath = relative
    # Save only the scene so Blender's UI state cannot leak the local home directory.
    bpy.data.libraries.write(str(HERE / 'solar-vortex-gt.blend'), {scene}, compress=False)


if '--assemble' not in sys.argv:
    bpy.ops.wm.open_mainfile(filepath=str(HERE / 'solar-vortex-gt-tripo.blend'))
    source = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    bake(source, reduce_scan(source))
assemble()
