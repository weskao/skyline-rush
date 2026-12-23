"""The car's own badge: an eclipsed sun whose corona is swept by the vortex. It replaces the relief on the scan.

Both badges sit on the centreline and the body is mirrored, so the design is symmetrical. It has no red: the lamp
shader reads red paint as a lens. The ring and crescent are the car's yellow, so they follow the equipped paint."""
import math
from typing import NamedTuple

import bmesh
import numpy as np
from mathutils import Vector
from mathutils.geometry import area_tri, delaunay_2d_cdt

GRAPHITE, SILVER, STEEL = (.055, .058, .066), (.86, .87, .89), (.5, .52, .56)
DENSITY = 5.5  # linear texel gain over the rest of the shell: about 1.6 mm a texel
RAYS, SWEEP = 12, .42


class Site(NamedTuple):
    """Master metres. `up` is the panel's own upward direction in the (forward, height) plane."""
    centre: tuple[float, float]
    up: tuple[float, float]
    radius: float
    half_width: float  # the cleared patch, which covers the old badge
    below: float
    above: float


NOSE = Site((2.196, .672), (-.857, .515), .084, .116, .155, .1)
TAIL = Site((-2.3935, .9053), (.45, .893), .051, .1, .059, .059)
SITES = NOSE, TAIL
SCAN = np.array((-5, -5, 5))  # scan frame to master metres


def frame(site, position):
    """Lateral offset, distance up the panel and height off it."""
    up = np.asarray(site.up) / math.hypot(*site.up)
    y, z = position[..., 1] - site.centre[0], position[..., 2] - site.centre[1]
    out = 1 if site.centre[0] > 0 else -1
    return position[..., 0], y * up[0] + z * up[1], out * (y * up[1] - z * up[0])


def patch(site, position, grow=0.):
    x, s, h = frame(site, position)
    return ((np.abs(x) < site.half_width + grow) & (s > -site.below - grow) & (s < site.above + grow)
            & (np.abs(h) < .05))


def panel_fit(points, heights):
    """The surrounding panel's crown, plus a membrane that meets it exactly at the rim."""
    def kernel(a):
        return -np.linalg.norm(a[:, None] - points[None], axis=2)

    def crown(a):
        x, s = a.T
        return np.c_[np.ones(len(a)), s, x * x, s * x * x]
    n, base = len(points), crown(points)
    system = np.block([[kernel(points) + 1e-6 * np.eye(n), base], [base.T, np.zeros((4, 4))]])
    weights = np.linalg.solve(system, np.r_[heights, np.zeros(4)])
    return lambda a: kernel(a) @ weights[:n] + crown(a) @ weights[n:]


def clear(edit, site, scan):
    """Cut the old relief out of the shell and close the hole with a panel fitted to the full scan around it."""
    label = edit.faces.layers.int.get('badge') or edit.faces.layers.int.new('badge')
    edit.verts.ensure_lookup_table()
    position = np.array([v.co for v in edit.verts]) * SCAN
    inside = patch(site, position)
    around = scan[patch(site, scan, .006) & ~patch(site, scan) & (scan[:, 0] > 0)]  # the half that is kept
    x, s, h = frame(site, around[::max(1, len(around) // 250)])
    panel = panel_fit(np.c_[np.r_[x, -x], np.r_[s, s]], np.r_[h, h])
    open_before = {e for e in edit.edges if e.is_boundary}
    bmesh.ops.delete(edit, geom=[edit.verts[i] for i in np.flatnonzero(inside)], context='VERTS')
    rim = [e for e in edit.edges if e.is_boundary and e not in open_before]
    verts = list({v for e in rim for v in e.verts})
    index = {v: i for i, v in enumerate(verts)}
    x, s, _ = frame(site, np.array([v.co for v in verts]) * SCAN)
    grid = np.stack(np.meshgrid(np.linspace(-1, 1, 11) * (site.half_width + .02),
                                np.linspace(-.02 - site.below, site.above + .02, 11)), axis=2).reshape(-1, 2)
    ends = np.array([[(x[index[v]], s[index[v]]) for v in e.verts] for e in rim])
    along = ends[:, 1] - ends[:, 0]
    at = np.clip(((grid[:, None] - ends[:, 0]) * along).sum(2) / (along ** 2).sum(1), 0, 1)
    gap = np.linalg.norm(ends[:, 0] + at[:, :, None] * along - grid[:, None], axis=2).min(axis=1)
    plan = np.r_[np.c_[x, s], grid[gap > .01]]
    out, _, faces, origin, *_ = delaunay_2d_cdt([Vector(p) for p in plan], [
        [index[v] for v in e.verts] for e in rim], [], 1, 1e-6)
    up = np.asarray(site.up) / math.hypot(*site.up)
    side = 1 if site.centre[0] > 0 else -1
    points = np.array([tuple(p) for p in out])
    lift = panel(points)
    # The cut follows whole faces, so it runs past the patch. Out there the scan itself is the panel.
    near = frame(site, scan[patch(site, scan, .04) & ~patch(site, scan) & (scan[:, 0] > 0)])
    for i in np.flatnonzero((np.abs(points[:, 0]) > site.half_width) | (points[:, 1] < -site.below)
                            | (points[:, 1] > site.above)):
        lift[i] = near[2][np.argmin((near[0] - abs(points[i, 0])) ** 2 + (near[1] - points[i, 1]) ** 2)]
    made = []
    for point, source, height in zip(out, origin, lift):
        if source and source[0] < len(verts):
            made.append(verts[source[0]])
            continue
        made.append(edit.verts.new(np.array((
            point.x, site.centre[0] + point.y * up[0] + side * height * up[1],
            site.centre[1] + point.y * up[1] - side * height * up[0])) / SCAN))
    for face in faces:
        edit.faces.new([made[i] for i in face[::-side]])[label] = SITES.index(site) + 1


def chart(edit, uv):
    """Lay each new panel out flat as one island. Loose rim slivers would get less than a texel each."""
    label = edit.faces.layers.int['badge']
    faces = [f for f in edit.faces if f.select]
    scale = math.sqrt(sum(area_tri(*(loop[uv].uv for loop in f.loops)) for f in faces)
                      / sum(f.calc_area() for f in faces)) * DENSITY / 5
    for face in faces:
        if face[label] and face.calc_center_median().x < 0:
            for loop in face.loops:
                x, s, _ = frame(SITES[face[label] - 1], np.array(loop.vert.co) * SCAN)
                loop[uv].uv = x * scale, s * scale


def design(x, s, pixel):
    """Paint and coverage for points in badge radii. `pixel` is the width of the soft edge."""
    x = np.abs(x)
    r, turn = np.hypot(x, s), np.arctan2(x, s)
    def fill(distance):
        return np.clip(.5 - distance / pixel, 0, 1)
    swept = turn - SWEEP * np.maximum(r - .42, 0) * np.sin(turn)
    ray = np.clip(np.rint(swept / math.tau * RAYS), 0, RAYS / 2)
    offset = swept - ray * math.tau / RAYS
    length = np.where(ray % 2 == 0, .94, .74)
    blade = np.where(r > .42, r * np.abs(offset) - .115 * (length - r) / (length - .42), .42 - r + .05)
    layers = [(GRAPHITE, np.maximum(fill(np.maximum(blade - 3.2 * pixel, r - 1.12)), fill(r - .5))),
              (STEEL, fill(blade)), (SILVER, fill(np.maximum(blade, -offset * r))),
              ('paint', fill(np.abs(r - .385) - .026)),
              ('paint', fill(np.maximum(r - .27, .27 - np.hypot(x, s + .1))))]
    return layers


def paint(colour, position, normal):
    """Lay the car's own yellow over the old badge, then the new one."""
    for site in SITES:
        x, s, h = frame(site, position)
        shadow = .045 if site is NOSE else 0  # The old V darkened the paint this far below the patch.
        near = patch(site, position, .03 + shadow) & (normal[:, :, 2 if site is NOSE else 1] * (1 if site is NOSE else -1) > .2)
        ground = colour[near]
        gold = np.minimum(ground[:, 0], ground[:, 1]) - ground[:, 2]
        yellow = np.median(ground[gold > .45], axis=0)
        edge = np.minimum.reduce([site.half_width - np.abs(x), s + site.below + shadow, site.above - s])
        weight = near * np.clip(edge / .006 + 1, 0, 1)
        colour += weight[:, :, None] * (yellow - colour)
        for tone, cover in design(x / site.radius, s / site.radius, .0014 / site.radius):
            tone = yellow if isinstance(tone, str) else np.asarray(tone, 'f')
            colour += (near * cover)[:, :, None] * (tone - colour)
