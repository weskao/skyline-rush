"""Seamless tread for the four stock road tyres, in physical millimetres."""
import math

import bpy
import numpy as np


def rubber(material):
    # One 160 mm repeat has four shoulder blocks. Mirror the sweep across the centre rib.
    v, u = np.mgrid[:256, :512]
    x, y = (u + .5) * .625 - 160, (v + .5) * .625
    w = np.abs(x)
    ramp = lambda edge: np.clip(edge / 2, 0, 1)
    channels = np.minimum(np.abs(w - 22), np.abs(w - 68))
    depth = 5.6 * ramp(5.6 - channels)
    lead = y + np.where(x > 0, 9, -9)
    shoulder = np.abs((lead - .48 * (w - 68) + .004 * (w - 90)**2 + 20) % 40 - 20)
    slots = ramp(4 - shoulder) * ramp(w - 68) * ramp((127 - w) * .25)
    inner = np.abs((lead - .86 * (w - 22) + 10) % 40 - 20)
    sipe = ramp(2.7 - inner) * ramp(w - 29) * ramp(68 - w)
    depth = np.maximum(depth, 4.2 * slots + 2.8 * sipe)
    # Keep the tire sidewall smooth. Only the shoulder slots wrap over the rounded edge.
    height = -depth + .6 * ramp(2 - np.abs(w - 135))
    dx = np.gradient(height, .625, axis=1)
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) / 1.25
    normals = np.stack((-dx, -dy, np.ones_like(dx)), axis=-1)
    normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
    shade = .34 + .66 * np.exp(-depth / 2)
    color = shade[:, :, None] * (.006, .0068, .0074)

    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')

    def texture(name, rgb, linear):
        image = bpy.data.images.new(name, 512, 256, alpha=False)
        image.colorspace_settings.name = 'Non-Color' if linear else 'sRGB'
        rgba = np.ones((256, 512, 4), 'f')
        rgba[:, :, :3] = rgb
        image.pixels.foreach_set(rgba.ravel())
        image.pack()
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        return tex.outputs['Color']

    bump = tree.nodes.new('ShaderNodeNormalMap')
    tree.links.new(texture('Solar tread normal', normals * .5 + .5, True), bump.inputs['Color'])
    tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    tree.links.new(texture('Solar tread rubber', color, False), bsdf.inputs['Base Color'])


def unwrap(mesh):
    uv = mesh.uv_layers.new().data
    for face in mesh.polygons:
        points = [mesh.vertices[i].co for i in face.vertices]
        # Put the UV seam under the contact patch and wrap only the faces that straddle it.
        turns = [(math.atan2(-p.y, p.z) / math.tau + .5) % 1 for p in points]
        seam = max(turns) - min(turns) > .5
        for i, p, turn in zip(face.loop_indices, points, turns):
            # The dark brake marks use the same material but never sample the tread.
            if math.hypot(p.y, p.z) < .3:
                uv[i].uv = (.04, 0)
            else:
                uv[i].uv = (.5 + p.x / .32, 16 * (turn + int(seam and turn < .5)))
