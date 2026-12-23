"""Spend the paint atlas on what can be seen: few large charts, one shared swatch for every hidden face."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import badge
import engine_cover

FLOOR, AERO = .2, .6  # linear texel density of the black floor and aero parts against the painted panels
CUTS = (-1.6, -.62, .85)  # metres, forward: a chart that would run most of the car's length is split here
WHEELS = ((.945, .423, 1.335), (.965, .435, -1.525))  # metres: the wells' hub half track, radius and station
SWATCH_Z = -1.  # the swatch card lies below the car until the front end takes its paint from it
CARD = (.44, .16)  # metres, at the painted panels' density
CELL = .018  # honeycomb pitch across the flats
CARD_ROWS = {'black': (.05, .08), 'yellow': (.15, .08), 'gloss': (.25, .04), 'graphite': (.25, .12),
             'chrome': (.33, .125)}
MESH = (.30, .02, 6 * CELL, 4 * CELL * math.sqrt(3) / 2)  # the honeycomb tile on the card: corner and size


def opening(x, y, z):
    """Panels that glazing.py and front.py cut away, held a little inside each opening."""
    import front, lamps  # they take their paint from this module
    w = abs(x)
    top, low = (np.interp(w, *zip(*edge)) for edge in (lamps.TOP, lamps.LOW))
    return ((y > 1.8 and z < front.BROW(front.S(w)) - .012)
            or (y > 1.55 and .5 < w < .97 and low + .01 < z < top - .01)
            or (.8 < -y < 1.92 and w < .5 and z > .95 and engine_cover.margin(x, -y) > .04)
            or (.36 < y < 1.04 - .48 * x * x and w < .45 + .18 * y and z > .915)
            or (-.29 < y < .5 - 1.95 * (z - 1.015) and .66 < w < .855 and 1.07 < z < 1.19))


def sight(tree, lift=.0001):
    """Tells whether any outside view reaches a face. `lift` clears a bent quad's own diagonal."""
    rays = []
    for i in range(120):
        z = 1 - 1.35 * (i + .5) / 120
        a, r = i * math.pi * (3 - math.sqrt(5)), math.sqrt(1 - z * z)
        rays.append(Vector((r * math.cos(a), r * math.sin(a), z)))

    def seen(face):
        normal, centre = face.normal, face.calc_center_median()
        for point in [centre, *(centre.lerp(v.co, .8) for v in face.verts)]:
            start = point + normal * lift
            if any(ray.dot(normal) > .02 and tree.ray_cast(start, ray)[0] is None for ray in rays):
                return True
        return False

    return seen


def hidden_faces(edit, scale):
    """Faces no outside view can reach, or that a later cut removes."""
    seen = sight(BVHTree.FromBMesh(edit))
    hidden = set()
    for face in edit.faces:
        if not face.select:
            continue
        x, y, z = face.calc_center_median() * scale
        well = abs(x) > .73 and any(math.hypot(y - station, z - radius) < radius for _, radius, station in WHEELS)
        if well or opening(x, y, z) or not seen(face):
            hidden.add(face)
    return hidden


def charts(faces):
    """Group faces by the axis their smoothed normal favours, then give slivers to the neighbour they lean on."""
    index = {f: i for i, f in enumerate(faces)}
    normal = np.array([f.normal for f in faces])
    area = np.array([f.calc_area() for f in faces])
    links = [(index[a], index[b], e.calc_length()) for e in {e for f in faces for e in f.edges}
             if len(e.link_faces) == 2 for a, b in [e.link_faces] if a in index and b in index]
    i, j = np.array([(a, b) for a, b, _ in links]).T
    length = np.array([n for *_, n in links])
    smooth = normal * area[:, None]
    for _ in range(12):
        step = smooth.copy()
        np.add.at(step, i, smooth[j] * .5)
        np.add.at(step, j, smooth[i] * .5)
        smooth = step / np.maximum(np.linalg.norm(step, axis=1), 1e-12)[:, None] * area[:, None]
    axes = np.concatenate((np.eye(3), -np.eye(3)))
    blend = smooth / np.maximum(area, 1e-12)[:, None]
    score = blend @ axes.T
    score[normal @ axes.T < .12] -= 4  # never project a face edge-on or from behind
    label = score.argmax(1)
    for _ in range(40):
        part = components(label, i, j)
        size = np.bincount(part, area)
        small = size[part] < .006 / 25  # scan units: 5 m to one
        move = False
        votes = {}
        for a, b, n in zip(i, j, length):
            for me, other in ((a, b), (b, a)):
                if small[me] and part[me] != part[other] and size[part[other]] > size[part[me]]:
                    key = part[me], label[other]
                    votes[key] = votes.get(key, 0) + n
        best = {}
        for (me, target), n in votes.items():
            if n > best.get(me, (0, 0))[0]:
                best[me] = n, target
        for k in np.flatnonzero(small):
            if part[k] in best:
                target = best[part[k]][1]
                if normal[k] @ axes[target] > .12:
                    label[k] = target
                    move = True
        if not move:
            break
    # One flank is as long as the car and no other chart fits beside it. Cut the long ones at the door and the doors' rear.
    part = components(label, i, j)
    station = np.array([f.calc_center_median().y for f in faces]) * -5
    for chart in range(part.max() + 1):
        mine = part == chart
        if np.ptp(station[mine]) > 1.7:
            label[mine] += 6 * (1 + np.digitize(station[mine], CUTS))
    return components(label, i, j), normal, area


def components(label, i, j):
    """Connected faces that share a label."""
    root = np.arange(len(label))
    same = label[i] == label[j]
    a, b = i[same], j[same]
    while True:
        low = np.minimum(root[a], root[b])
        before = root.copy()
        np.minimum.at(root, a, low)
        np.minimum.at(root, b, low)
        root = root[root]
        if (root == before).all():
            return np.unique(root, return_inverse=True)[1]


def unwrap(mesh, scale):
    """Edit mode, with the kept half selected. `scale` takes the scan frame to master metres."""
    edit = bmesh.from_edit_mesh(mesh)
    uv = edit.loops.layers.uv.active or edit.loops.layers.uv.new('UVMap')
    size = Vector((abs(scale[0]),) * 3)
    hidden = hidden_faces(edit, Vector(scale))
    faces = [f for f in edit.faces if f.select and f not in hidden]
    part, normal, area = charts(faces)
    mean = np.stack([np.bincount(part, normal[:, k] * area) for k in range(3)], 1)
    basis = {}
    for face, chart in zip(faces, part):
        if chart not in basis:
            n = Vector(mean[chart]).normalized()
            across = (Vector((0, 0, 1)) if abs(n.z) < .7 else Vector((0, 1, 0))).cross(n).normalized()
            basis[chart] = across, n.cross(across)
        across, up = basis[chart]
        x, y, z = face.calc_center_median() * Vector(scale)
        density = FLOOR if face.normal.z < -.5 and z < .3 else AERO if (y < -1.9 and z < .42) or z < .16 else 1
        for loop in face.loops:
            p = loop.vert.co * size * density
            loop[uv].uv = p.dot(across), p.dot(up)
    card = edit.faces.new([edit.verts.new((x / scale[0], y / scale[1], SWATCH_Z / scale[2]))
                           for x, y in ((0, 0), (CARD[0], 0), CARD, (0, CARD[1]))])
    for loop in card.loops:
        loop[uv].uv = loop.vert.co.x * scale[0], loop.vert.co.y * scale[1]
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)  # or packing would take in the hidden neighbours
    for face in edit.faces:
        face.select_set(False)
    for face in (*faces, card):
        face.select_set(True)
    bmesh.update_edit_mesh(mesh)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.0018, shape_method='CONCAVE')
    edit = bmesh.from_edit_mesh(mesh)
    uv = edit.loops.layers.uv.active
    card = max((f for f in edit.faces if f.select), key=lambda f: abs(f.calc_center_median().z * scale[2] - .7))
    at = card_map(card, uv, scale)
    black = at(*CARD_ROWS['black'])
    painted = {f for f in edit.faces if f.select}
    for face in edit.faces:
        if face not in painted:
            for loop in face.loops:
                loop[uv].uv = black
    corner = [Vector(at(0, 0)), Vector(at(1, 0))]
    print(f'ATLAS {len(basis)} charts, {len(hidden)} hidden faces, '
          f'{1000 / (1024 * (corner[1] - corner[0]).length):.2f} mm per texel')
    bmesh.update_edit_mesh(mesh)


def card_map(face, uv, scale=(1, 1, 1)):
    """Metres on the swatch card to atlas coordinates."""
    corner = {}
    for loop in face.loops:
        x, y = loop.vert.co.x * scale[0], loop.vert.co.y * scale[1]
        corner[x > CARD[0] / 2, y > CARD[1] / 2] = loop[uv].uv.copy()
    zero = corner[False, False]
    along, up = (corner[True, False] - zero) / CARD[0], (corner[False, True] - zero) / CARD[1]
    return lambda x, y: tuple(zero + along * x + up * y)


def take_card(body):
    """Lift the swatch card out of the shell. Returns its map for the parts that borrow the car's paint."""
    mesh = bmesh.new()
    mesh.from_mesh(body.data)
    card = [f for f in mesh.faces if f.calc_center_median().z < SWATCH_Z / 2]
    at = card_map(card[0], mesh.loops.layers.uv.active)
    bmesh.ops.delete(mesh, geom=[v for f in card for v in f.verts], context='VERTS')
    mesh.to_mesh(body.data)
    mesh.free()
    return at


def honeycomb(x, y):
    """Distance to the nearest cell wall, as a fraction of half a cell."""
    row = CELL * math.sqrt(3) / 2
    best = np.full(np.shape(x), np.inf)
    second = best.copy()
    j = np.round(y / row)
    for dj in (-1, 0, 1):
        k = j + dj
        shift = (k % 2) * .5
        i = np.round(x / CELL - shift)
        for di in (-1, 0, 1):
            d = np.hypot(x - (i + di + shift) * CELL, y - k * row)
            second = np.where(d < best, best, np.minimum(second, d))
            best = np.minimum(best, d)
    return (second - best) / CELL


def paint_card(colour, position, paints):
    x, y, z = np.moveaxis(position, 2, 0)
    card = np.abs(z - SWATCH_Z) < .05
    for name, (middle, level) in CARD_ROWS.items():
        wide = .035 if level == .125 else .05
        colour[card & (np.abs(x - middle) <= wide) & (np.abs(y - level) <= min(level, CARD[1] - level))] = paints[name]
    left, low, width, height = MESH
    tile = card & (x > .3) & (y < .09)
    wall = 1 - np.clip((honeycomb(x[tile] - left, y[tile] - low) - .16) / .1, 0, 1)
    hole, rib = np.asarray(paints['hole']), np.asarray(paints['rib'])
    colour[tile] = hole + wall[:, None] * (rib - hole)
