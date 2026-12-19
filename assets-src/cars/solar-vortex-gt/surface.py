"""Fair the scan in metres. Keep the wheel arches, sharp creases and panel boundaries crisp."""
import bpy
import numpy as np


def finish(material):
    # The Garage multiplies these relative responses by the equipped paint's PBR factors.
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    atlas = bsdf.inputs['Base Color'].links[0].from_node.image
    rgb = np.empty((1024, 1024, 4), 'f')
    atlas.pixels.foreach_get(rgb.ravel())
    r, g, b = np.moveaxis(rgb, 2, 0)[:3]
    gold = np.clip((np.minimum(r, g) - b - .025) / .15, 0, 1)
    lens = np.clip((r - 3 * np.maximum(g, b) - .01) / .08, 0, 1)
    # Restore the yellow lost to the scan's white highlights without tinting the lenses or trim.
    r += r * (1 - r) * .15 * gold
    g += g * (1 - g) * .18 * gold
    b *= 1 - .65 * gold
    atlas.pixels.foreach_set(rgb.ravel())
    atlas.pack()
    packed = np.ones_like(rgb)
    packed[:, :, 1] = 1 - .12 * gold - .38 * lens
    packed[:, :, 2] = (.68 + .32 * gold) * (1 - .9 * lens)
    packed = packed.reshape(512, 2, 512, 2, 4).mean(axis=(1, 3))
    texture = tree.nodes.new('ShaderNodeTexImage')
    texture.image = bpy.data.images.new('Solar surface', 512, 512, alpha=False)
    texture.image.colorspace_settings.name = 'Non-Color'
    texture.image.pixels.foreach_set(packed.ravel())
    texture.image.pack()
    channels = tree.nodes.new('ShaderNodeSeparateColor')
    tree.links.new(texture.outputs['Color'], channels.inputs['Color'])
    for name, channel in [('Roughness', 'Green'), ('Metallic', 'Blue')]:
        scale = tree.nodes.new('ShaderNodeMath')
        scale.operation = 'MULTIPLY'
        scale.inputs[1].default_value = bsdf.inputs[name].default_value
        tree.links.new(channels.outputs[channel], scale.inputs[0])
        tree.links.new(scale.outputs[0], bsdf.inputs[name])


def fair_shell(body):
    mesh = body.data
    vertices = np.empty((len(mesh.vertices), 3), 'f')
    mesh.vertices.foreach_get('co', vertices.ravel())
    x, y, z = vertices.T
    # Crown and windshield fitted to the original centreline, without the scan's raised ridges.
    crown = np.interp(y, [-.91, -.65, -.42, -.19, 0, .15, .25, .35, .45, .7, .9, 1.1, 1.2],
                     [1.308, 1.362, 1.39, 1.401, 1.401, 1.388, 1.37, 1.338, 1.293, 1.17, 1.067, .96, .906])
    glass = np.clip((y - .15) / .25, 0, 1)
    crown -= (.122 + .063 * glass) * x * x
    weight = np.minimum.reduce([(.68 - np.abs(x)) / .11, (y + .92) / .22, (1.18 - y) / .13,
                                (.075 - np.abs(crown - z)) / .03]).clip(0, 1)
    z += weight * (crown - z)

    # Project short-wave ripples along the local normal only. Tangential smoothing would drag the stripes.
    mesh.vertices.foreach_set('co', vertices.ravel())
    mesh.update()
    normals = np.empty_like(vertices)
    mesh.vertices.foreach_get('normal', normals.ravel())
    pairs = np.empty((len(mesh.edges), 2), 'i')
    mesh.edges.foreach_get('vertices', pairs.ravel())
    i, j = np.concatenate((pairs, pairs[:, ::-1])).T
    dot = np.einsum('ij,ij->i', normals[i], normals[j])
    lengths = np.linalg.norm(vertices[j] - vertices[i], axis=1)
    weights = np.clip((dot - .72) / .24, 0, 1) / np.maximum(.01, lengths)
    total = np.maximum(1e-6, np.bincount(i, weights, minlength=len(vertices)))
    original = vertices.copy()
    # Fade to the measured hinge pocket and the intake return where the door pivots.
    distance = np.minimum(np.abs(y - .81), np.abs(y + .61))
    protect = np.clip((.21 - distance) / .09, 0, 1) * np.clip((np.abs(x) - .86) / .1, 0, 1)
    for _ in range(7):
        step = np.einsum('ij,ij->i', vertices[j] - vertices[i], normals[i])
        delta = np.bincount(i, weights * step, minlength=len(vertices)) / total
        offset = np.einsum('ij,ij->i', vertices - original, normals)
        shift = np.clip(offset + .54 * delta, -.005, .005) - offset
        vertices += normals * (shift * (1 - protect))[:, None]
    mesh.vertices.foreach_set('co', vertices.ravel())
    mesh.update()
    mesh.set_sharp_from_angle(angle=np.deg2rad(51))
    bsdf = next(n for n in body.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = .32
    bsdf.inputs['Coat Roughness'].default_value = .21
    finish(body.active_material)
