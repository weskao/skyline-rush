"""Spend the atlas on the tail and repaint its paint and lamps from measured body positions."""
import math

import bmesh
import bpy
import numpy as np

TAIL_DENSITY = 2.2  # linear texel gain over the rest of the shell
HIDDEN_DENSITY = .35  # floor pan and scanned wheels: flat black, or cut away with the wells
WHEELS = ((.079, .267), (.0814, -.305))  # scan frame: radius (also the hub height) and station
BAR_HEIGHT, BAR_HALF = 1.0195, .285  # metres: the lip lamp's centreline and half length
RED, SMOKE = (.9, .04, .03), (.03, .03, .035)


def spend_atlas(mesh):
    """Edit mode, after the projection. Scan frame: -5x is the game's lateral axis, -5y forward, 5z up."""
    edit = bmesh.from_edit_mesh(mesh)
    uv = edit.loops.layers.uv.active
    for face in edit.faces:
        if not face.select:
            continue
        x, y, z = face.calc_center_median()
        wheel = abs(x) > .146 and any(math.hypot(y - station, z - r) < r + .004 for r, station in WHEELS)
        if wheel or (z < .024 and face.normal.z < -.5):
            scale = HIDDEN_DENSITY
        elif y > .39 and z > .11:
            scale = TAIL_DENSITY
        else:
            continue
        for loop in face.loops:
            loop[uv].uv *= scale  # Scaled faces leave their island; packing places every island afresh.
    bmesh.update_edit_mesh(mesh)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.002, shape_method='CONCAVE')


def pixels(image):
    size = image.size[0]
    data = np.empty((size, size, 4), 'f')
    image.pixels.foreach_get(data.ravel())
    return data


def maps(material, size):
    """Per-texel position in the master's metres (x lateral, y forward, z up) and the facet normal."""
    tree = material.node_tree
    out = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    surface = out.inputs[0].links[0].from_socket
    geometry = tree.nodes.new('ShaderNodeNewGeometry')
    encode = tree.nodes.new('ShaderNodeVectorMath')
    encode.operation = 'MULTIPLY_ADD'  # Bakes clamp below zero: store [-1, 1] as [0, 1].
    encode.inputs[1].default_value = encode.inputs[2].default_value = (.5, .5, .5)
    emit = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(encode.outputs[0], emit.inputs[0])
    tree.links.new(emit.outputs[0], out.inputs[0])
    target = tree.nodes.new('ShaderNodeTexImage')
    tree.nodes.active = target
    result = []
    for socket in ('Position', 'True Normal'):
        target.image = bpy.data.images.new(socket, size, size, alpha=False, float_buffer=True, is_data=True)
        tree.links.new(geometry.outputs[socket], encode.inputs[0])
        bpy.ops.object.bake(type='EMIT', margin=4, margin_type='EXTEND')
        result.append((pixels(target.image)[:, :, :3] * 2 - 1) * (-1, -1, 1))
        bpy.data.images.remove(target.image)
    for node in (geometry, encode, emit, target):
        tree.nodes.remove(node)
    tree.links.new(surface, out.inputs[0])
    return result[0] * 5, result[1]


def ramp(value, low, high):
    return np.clip((value - low) / (high - low), 0, 1)


def repaint(rgb, position, normal):
    """The scan baked the wing's shadow into the deck and smeared the lip lamp. Lay both down from measurements."""
    x, y, z = np.moveaxis(position, 2, 0)
    x = np.abs(x)
    colour = rgb[:, :, :3]
    r, g, b = np.moveaxis(colour.copy(), 2, 0)
    gold = np.minimum(r, g) - b
    redness = r - 2.2 * np.maximum(g, b)
    tail = y < -1.84
    yellow = np.median(colour[tail & (gold > .45)], axis=0)  # the car's own paint, so the repaint has no edge

    def lay(paint, weight):
        colour[:] += weight[:, :, None] * (np.asarray(paint, 'f') - colour)

    # Deck: the lowest upward surface of each 1 cm plan cell, which leaves the wing stanchions above it black.
    up = tail & (normal[:, :, 2] > .55) & (x < .9) & (z > 1) & (z < 1.25) & (redness < .05)
    cell = (x[up] * 100).astype(int) + 200 * (-y[up] * 100).astype(int)
    floor = np.full(cell.max() + 1, np.inf, 'f')
    np.minimum.at(floor, cell, z[up])
    deck = np.zeros(x.shape, 'f')
    deck[up] = (z[up] < floor[cell] + .015) * ramp(-y[up], 1.84, 1.9)
    lay(yellow, deck)
    lay(SMOKE, deck * (1 - ramp(x, .004, .006)))  # the centre pinstripe runs back to the lip

    # Ducktail lip: clean paint, then a smoked housing and a slim red blade that droops towards its ends.
    lip = tail & (y < -2.3) & (normal[:, :, 1] < -.5) & (z > .944) & (z < 1.05)
    face = lip * (1 - ramp(x, .36, .42)) * np.maximum(ramp(z, .972, .98), ramp(gold, .15, .3))  # not the badge
    lay(yellow, face)
    drop = z - (BAR_HEIGHT - .005 * (x / BAR_HALF) ** 2)
    for paint, half, thick in ((SMOKE, BAR_HALF + .03, .0165), (RED, BAR_HALF, .0065)):
        taper = np.maximum(1 - (x / half) ** 4, 1e-6)  # both layers thin to a point at each end
        lay(paint, lip * (x < half) * (1 - ramp(np.abs(drop) / (thick * taper), .8, 1)))

    # Side lamps: a saturated signature in a smoked housing, where the scan left pink blades on grey lenses.
    lamp = tail & (x > .38) & (z > .84) & (z < 1) & (y < -1.9)
    signature = lamp * ramp(redness, .05, .2)
    colour *= (1 - .5 * lamp * (1 - signature) * (1 - ramp(gold, .1, .25)))[:, :, None]
    lay(RED, signature)
    return rgb


def paint(material, image):
    rgb = pixels(image)
    position, normal = maps(material, image.size[0])
    image.pixels.foreach_set(repaint(rgb, position, normal).ravel())
