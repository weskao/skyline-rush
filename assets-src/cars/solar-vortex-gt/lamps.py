"""Headlights in the front fenders and the six round lamps in the bumper. Master metres: x lateral, y forward, z up."""
import math

import bpy
import numpy as np
from mathutils import Vector

import front
from panels import Panels, smooth

# Lens outline in front view (lateral, height), read from the seam the scan painted on the fender.
TOP = [(.48, .623), (.514, .668), (.561, .714), (.629, .754), (.707, .793), (.80, .832), (.864, .861), (.904, .870), (.985, .861)]
LOW = [(.48, .623), (.543, .631), (.65, .650), (.757, .668), (.857, .689), (.920, .707)]
END = [(.920, .707), (.964, .754), (.988, .786), (.996, .829), (.985, .861)]
ACROSS, UP = 14, 5
# The lamp's own texture: where each colour sits, and its sRGB value. Off the paint atlas, so no repaint reaches the amber.
GLOW = {'white': ((.25, .5), (.93, .97, 1)), 'amber': ((.75, .5), (.55, .26, .02))}


class Socket:
    """A smooth face fitted to the fender around the outline. `at` places a point by run, rise and height above it."""

    def __init__(self, tree):
        self.tree = tree

        def cast(points):
            return np.array([tree.ray_cast(Vector((x, 4, z)), Vector((0, -1, 0)))[0] for x, z in points])

        edge = np.array(LOW + END[1:] + TOP[-2:0:-1])
        middle = edge.mean(axis=0)
        rings = [cast(middle + (edge - middle) * grow) for grow in (1, 1.05, 1.1)]
        self.origin = rings[0].mean(axis=0)
        normal = np.linalg.svd(rings[0] - self.origin)[2][2]
        self.normal = normal * np.sign(normal[2])
        run = rings[0][len(LOW) + 2] - rings[0][0]
        run -= self.normal * run.dot(self.normal)
        self.run = run / np.linalg.norm(run)
        self.rise = np.cross(self.normal, self.run)
        self.rise *= np.sign(self.rise[2])
        local = np.concatenate([self.local(ring) for ring in (rings[0], *rings)])  # the seam itself counts twice
        self.fit = np.linalg.lstsq(self.terms(*local.T[:2]), local[:, 2], rcond=None)[0]
        seam = self.local(rings[0])
        print(f'HEADLIGHT seam within {1000 * np.abs(self.terms(*seam.T[:2]) @ self.fit - seam[:, 2]).max():.1f} mm')
        self.curves = [smooth(self.local(cast(points))[:, :2])[1] for points in (LOW, TOP, END)]

    def local(self, points):
        return (points - self.origin) @ np.stack((self.run, self.rise, self.normal), axis=1)

    @staticmethod
    def terms(p, q):
        p, q = np.asarray(p) * 2.5, np.asarray(q) * 2.5
        return np.stack([p**i * q**j for i in range(4) for j in range(4 - i)], axis=-1)

    def on(self, curve, t):
        s = curve[:, 0] / curve[-1, 0]
        return np.array([np.interp(t, s, curve[:, k]) for k in (1, 2)])

    def at(self, u, v, height=0.):
        low, top, end = self.curves
        flat = (1 - v) * self.on(low, u) + v * self.on(top, u)
        flat += u * (self.on(end, v) - (1 - v) * self.on(low, 1) - v * self.on(top, 1))
        height += float(self.terms(*flat) @ self.fit)
        return Vector(self.origin + self.run * flat[0] + self.rise * flat[1] + self.normal * height)


def depth(u):
    t = min(1, u / .35)
    return .016 + .036 * t * t * (3 - 2 * t)


def grid(socket, height):
    return [[socket.at(i / ACROSS, j / UP, height(i / ACROSS)) for i in range(ACROSS + 1)] for j in range(UP + 1)]


def rim(socket):
    """Around the opening: (u, v), the shell's own surface there and the lens normal."""
    ring = ([(i / ACROSS, 0) for i in range(ACROSS)] + [(1, j / UP) for j in range(UP)]
            + [(i / ACROSS, 1) for i in range(ACROSS, 0, -1)])  # the inner tip is a point
    normal = Vector(socket.normal)
    return [(uv, socket.tree.ray_cast(socket.at(*uv, .1), -normal)[0], normal) for uv in ring]


def housing(socket, panels):
    ring = rim(socket)
    ring.append(ring[0])
    panels.sheet(grid(socket, lambda u: -depth(u)), 'gloss', socket.normal)
    middle = socket.at(.5, .5)
    for (uv, p, _), (uv1, q, _) in zip(ring, ring[1:]):
        panels.sheet([[p, q], [socket.at(*uv, -depth(uv[0])), socket.at(*uv1, -depth(uv1[0]))]], 'gloss', middle - (p + q) / 2)


def bar(socket, panels, lit, path, width, glow='white'):
    """A raised light guide along a run and rise path."""
    _, points = smooth(path, 14)
    line = [socket.at(u, v, -.012) for _, u, v in points]
    normal = Vector(socket.normal)
    rows = [[], [], [], [], []]
    for k, p in enumerate(line):
        along = (line[min(k + 1, len(line) - 1)] - line[max(k - 1, 0)]).normalized()
        side = normal.cross(along).normalized() * width * .5
        foot = normal * -max(.004, depth(points[k][1]) - .012)
        for row, q in zip(rows, (p - side + foot, p - side, p + normal * .003, p + side, p + side + foot)):
            row.append(q)
    lit.sheet(rows[1:4], glow, normal)
    panels.sheet(rows[:2], 'chrome', line[0] - line[0] + (rows[0][5] - rows[4][5]))
    panels.sheet(rows[3:], 'chrome', rows[4][5] - rows[0][5])
    for k in (0, -1):
        panels.sheet([[rows[0][k], rows[4][k]], [rows[1][k], rows[3][k]]], 'chrome', line[k] - line[-1 - k])


def lathe(panels, centre, axis, profile, paints, count=10):
    """Rings of (radius, height) turned about an axis."""
    a = axis.orthogonal().normalized()
    b = axis.cross(a)
    rings = [[centre + axis * h + (a * math.cos(t) + b * math.sin(t)) * r
              for t in (math.tau * k / count for k in range(count + 1))] for r, h in profile]
    for low, high, paint in zip(rings, rings[1:], paints):
        for k in range(count):
            out = (low[k] + high[k]) / 2 - centre
            panels.sheet([low[k:k + 2], high[k:k + 2]], paint, axis + (out - axis * out.dot(axis)) * 20 if paint == 'gloss' else axis)


def headlights(socket, panels, lit):
    bar(socket, panels, lit, [(.045, .52), (.16, .70), (.38, .80), (.70, .84), (.965, .86)], .017)
    bar(socket, panels, lit, [(.86, .74), (.77, .45), (.675, .12)], .016)
    bar(socket, panels, lit, [(.965, .66), (.91, .43), (.835, .20)], .014, 'amber')
    centre = socket.at(.53, .37, -depth(.53))
    axis = Vector(socket.normal)
    lathe(panels, centre, axis, ((.029, 0), (.029, .026), (.024, .029), (.022, .020)), ('gloss', 'chrome', 'gloss'))
    lathe(panels, centre, axis, ((.022, .020), (.018, .027), (.010, .031)), ('chrome', 'gloss'))
    lathe(lit, centre, axis, ((.010, .031), (0, .033)), ('white',))


def six(panels):
    a, b = front.PODS
    for run in (.17, .47, .77):
        s = a + (b - a) * run
        shelf = (front.WING(s) + front.TOP(s)) / 2 + .004
        for z, room in ((shelf - .003, front.WING(s) + .012), (shelf + .005, front.TOP(s) - .016)):
            middle, radius = (z + room) / 2, min(.041, abs(room - z) / 2 - .004)
            foot = front.P(s, middle, -.084)
            axis = (front.P(s, middle, 0) - foot).normalized()
            lathe(panels, foot, axis, ((radius, 0), (radius, .040), (radius * .82, .042)), ('gloss', 'graphite'))
            lathe(panels, foot, axis, ((radius * .82, .036), (radius * .5, .045), (0, .048)), ('chrome', 'gloss'))


def glow(material):
    image = bpy.data.images.new('solar_lamp', 8, 8)
    pixels = np.ones((8, 8, 4), 'f')
    pixels[:, :4, :3], pixels[:, 4:, :3] = GLOW['white'][1], GLOW['amber'][1]
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    nodes = material.node_tree.nodes
    texture = nodes.new('ShaderNodeTexImage')
    texture.image = image
    surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    for slot in ('Base Color', 'Emission Color'):
        material.node_tree.links.new(texture.outputs['Color'], surface.inputs[slot])


def build(body, collection, swatch, socket, mats):
    panels, cover = Panels(swatch), Panels(swatch)
    lit = Panels(lambda *at: at, {name: at for name, (at, _) in GLOW.items()})
    housing(socket, panels)
    headlights(socket, panels, lit)
    six(panels)
    cover.sheet(grid(socket, lambda u: -.0015), 'gloss', socket.normal)
    panels.join(body)
    glow(mats['solar_lamp'])
    collection.objects.link(lit.mesh('headlamp', mats['solar_lamp']))
    cover.place('headlamp_lens', collection, mats['solar_lens'])
