"""Extract the Tripo engine cover and transfer its original surface to the moving game mesh."""
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

from roadster_materials import make_materials


def margin(x, d):
    # The painted boundary, in metres. Only the perimeter is traced; all relief comes from Tripo.
    w = abs(x)
    nose = np.interp(w, [0, .12, .28, .43, .49, .53, .56], [.854, .849, .819, .785, .781, .793, .83])
    width = np.interp(d, [.78, .83, 1.11, 1.40, 1.48, 1.55, 1.70, 1.81, 1.89, 1.93, 1.95],
                        [.53, .55, .535, .496, .484, .458, .34, .25, .14, .074, 0])
    return np.minimum(np.minimum(d - nose, width - w), 1.946 - d)


def extract(collection):
    with bpy.data.libraries.load(str(Path(__file__).with_name('solar-vortex-gt-tripo.blend'))) as (_, data):
        data.meshes = ['Solar Vortex GT']
    mesh = data.meshes[0]
    points = np.empty((len(mesh.vertices), 3), 'f')
    mesh.vertices.foreach_get('co', points.ravel())
    points *= (-5, -5, 5)
    x, y, h = points.T
    keep = (h > 1) & (h < 1.36) & (y < -.76) & (y > -1.96) & (abs(x) < .56)
    keep[keep] = margin(x[keep], -y[keep]) > 0
    faces = np.empty((len(mesh.polygons), 3), 'i')
    mesh.loops.foreach_get('vertex_index', faces.ravel())
    mask = keep[faces].all(axis=1)
    used, indices = np.unique(faces[mask], return_inverse=True)
    patch = bpy.data.meshes.new('Tripo cover')
    patch.from_pydata(points[used].tolist(), [], indices.reshape(-1, 3).tolist())
    uv = np.empty((len(mesh.polygons), 3, 2), 'f')
    mesh.uv_layers.active.data.foreach_get('uv', uv.ravel())
    patch.uv_layers.new().data.foreach_set('uv', uv[mask].ravel())
    patch.polygons.foreach_set('use_smooth', np.ones(len(patch.polygons), bool))
    patch.materials.append(mesh.materials[0])
    source = bpy.data.objects.new('Tripo cover', patch)
    collection.objects.link(source)
    bpy.data.meshes.remove(mesh)
    return source


def build(collection):
    source = extract(collection)
    # Weld across source UV islands before reduction. Keep the original for both bakes.
    mesh = source.data.copy()
    mesh.uv_layers.remove(mesh.uv_layers.active)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.000002)
    bm.to_mesh(mesh)
    bm.free()
    hatch = bpy.data.objects.new('solar_hatch', mesh)
    collection.objects.link(hatch)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = hatch
    hatch.select_set(True)
    reduce = hatch.modifiers.new('Preserve duct edges', 'DECIMATE')
    reduce.ratio = 1810 / len(mesh.polygons)
    bpy.ops.object.modifier_apply(modifier=reduce.name)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=.004, margin_method='FRACTION')
    bpy.ops.object.mode_set(mode='OBJECT')
    material = make_materials({'solar_graphite': ((1, 1, 1), .24, .40, {'cull': False})})['solar_graphite']
    mesh.materials.clear()
    mesh.materials.append(material)
    tree = material.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    source.select_set(True)
    for kind in ('DIFFUSE', 'NORMAL'):
        texture = tree.nodes.new('ShaderNodeTexImage')
        texture.image = bpy.data.images.new('Tripo cover ' + kind, 512, 512, alpha=False)
        if kind == 'NORMAL':
            texture.image.colorspace_settings.name = 'Non-Color'
        tree.nodes.active = texture
        bpy.ops.object.bake(type=kind, pass_filter={'COLOR'}, use_selected_to_active=True,
                            cage_extrusion=.012, max_ray_distance=.026, margin=3, margin_type='EXTEND')
        texture.image.pack()
        if kind == 'NORMAL':
            normal = tree.nodes.new('ShaderNodeNormalMap')
            tree.links.new(texture.outputs[0], normal.inputs['Color'])
            tree.links.new(normal.outputs[0], shader.inputs['Normal'])
        else:
            tree.links.new(texture.outputs[0], shader.inputs['Base Color'])
    bpy.data.objects.remove(source, do_unlink=True)
    hatch.parent = collection.objects['solar_deck']
    mesh.transform(Matrix.Translation(-hatch.parent.location))
