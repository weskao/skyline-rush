"""The livery's hero shapes, traced from the reference views and the scan. Side view (forward, height) or top view
(forward, |lateral|), in master metres. The scan smeared these lines past the point where a threshold can recover them."""
import numpy as np

from panels import smooth

# Panels wiped back to graphite before the clean shapes go down.
CLEAR = [
    ('side', [(-1.49, 1.146), (-1.35, 1.214), (-1.09, 1.226), (-.43, 1.08), (.01, .926), (.01, .894), (-.35, .95),
              (-.87, 1.024), (-1.15, 1.058), (-1.33, 1.094), (-1.47, 1.106)]),
    ('side', [(-1.254, .974), (-1.07, .95), (-.77, .79), (-.7, .65), (-.65, .51), (-.77, .526), (-.99, .71), (-1.17, .87)]),
    ('side', [(-.5, .72), (-.45, .72), (-.3, .69), (.2, .61), (.2, .5), (-.18, .5), (-.62, .46), (-.62, .53)]),
    ('side', [(.2, .61), (.45, .57), (.78, .55), (.91, .44), (.91, .3), (.57, .275), (.2, .43)]),
    ('side', [(1.73, .67), (1.85, .62), (2.0, .4), (1.85, .38), (1.74, .5)]),
    ('side', [(.1, 1.36), (.3, 1.36), (.98, .97), (.92, .935), (.78, .945), (.55, 1.07), (.1, 1.26)]),
    ('top', [(-.66, .4), (-.66, .585), (.24, .6), (.24, .41)]),
    ('top', [(1.3, -.02), (1.3, .33), (1.62, .26), (2.34, .16), (2.42, .16), (2.42, -.02)]),
    ('top', [(1.3, .43), (1.38, .36), (1.56, .27), (1.56, .3), (1.45, .37)]),
]
# Filled panels.
FIELDS = [
    ('side', [(-.36, .652), (-.2, .642), (.318, .572), (.660, .284), (.572, .284), (.245, .535), (-.2, .610), (-.36, .636)]),
    ('top', [(-.82, -.02), (-.82, .035), (.13, .015), (.13, -.02)]),
    ('top', [(2.42, -.02), (2.42, .112), (2.36, .118), (2.2, .139), (2.0, .166), (1.87, .181), (1.66, .212), (1.5, .243), (1.36, .288), (1.5, .226),
             (1.7, .176), (1.9, .149), (1.7, .16), (1.5, .172), (1.32, .184), (1.335, -.02)]),
    ('top', [(1.8, .7), (1.933, .622), (2.04, .545), (2.14, .488), (2.04, .556), (1.933, .642), (1.86, .7), (1.8, .745)]),
    ('top', [(1.8, .53), (1.94, .488), (2.1, .445), (1.94, .508), (1.8, .556)]),
    ('side', [(.375, .558), (.478, .546), (.905, .262), (.80, .262)]),
    ('side', [(.541, .541), (.640, .533), (.905, .392), (.905, .284)]),
    ('side', [(.128, 1.33), (.215, 1.335), (.34, 1.268), (.55, 1.152), (.916, .946), (.80, .944), (.655, 1.035),
              (.435, 1.162), (.255, 1.27), (.13, 1.297)]),
]
# Pinstripes: forward, height or lateral, half width in millimetres.
LINES = [
    ('side', 'yellow', [(-1.36, 1.176, 1), (-1.07, 1.13, 6), (-.81, 1.05, 6), (-.55, .986, 5), (-.36, .966, 1)]),
    ('side', 'yellow', [(-1.14, 1.2, 1), (-.83, 1.12, 6), (-.55, 1.02, 6), (-.28, .966, 1)]),
    ('side', 'yellow', [(-1.3, 1.072, 4), (-.87, 1.038, 5), (-.55, .994, 4), (-.35, .965, 1)]),
    ('side', 'yellow', [(-.47, 1.06, 1), (-.27, .97, 6), (-.03, .91, 1)]),
    ('side', 'yellow', [(-1.23, .964, 1), (-1.03, .81, 7), (-.85, .65, 7), (-.74, .545, 1)]),
    ('side', 'yellow', [(-1.08, .926, 1), (-.93, .83, 7), (-.794, .76, 6), (-.72, .635, 1)]),
    ('side', 'yellow', [(-.89, .76, 1), (-.80, .65, 5), (-.67, .52, 1)]),
    ('side', 'yellow', [(-.45, .71, 1), (-.352, .644, 8)]),
    ('side', 'yellow', [(-.46, .64, 3), (-.366, .556, 3.5)]),
    ('side', 'yellow', [(-.5, .55, 3.5), (-.186, .52, 1)]),
    ('side', 'yellow', [(1.722, .642, 7), (1.82, .564, 7), (1.935, .41, 1)]),
    ('side', 'yellow', [(-1.13, .139, 3.5), (.45, .12, 3.5), (.9, .11, 3.5)]),
    ('top', 'yellow', [(-.64, .557, 3.5), (.23, .573, 3.5)]),
    ('top', 'yellow', [(-.64, .513, 3.5), (.23, .533, 3.5)]),
    ('top', 'yellow', [(-.64, .469, 3.5), (.23, .487, 3.5)]),
    ('top', 'yellow', [(-.49, .427, 3.5), (.23, .437, 3.5)]),
    ('top', 'black', [(-.86, 0, 4), (.24, 0, 4)]),
    # The bonnet's shut line, from the emblem to the headlight.
    ('top', 'gap', [(y, x, 2.2) for _, y, x in smooth([(1.94, .552), (2.017, .478), (2.083, .367), (2.13, .25), (2.165, .13)], 16)[1]]),
]


# Where the windscreen's border meets the A pillar: forward, |lateral|.
SCREEN_EDGE = [(.13, .635), (.25, .655), (.4, .705), (.55, .75), (.7, .775), (.85, .79), (.95, .755), (1.1, .7)]


def distance(u, v, polygon):
    """Signed distance to a polygon, positive inside."""
    inside = np.zeros(u.shape, bool)
    best = np.full(u.shape, np.inf, 'f')
    for (a, b), (c, d) in zip(polygon, polygon[1:] + polygon[:1]):
        t = np.clip(((u - a) * (c - a) + (v - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1)
        best = np.minimum(best, np.hypot(u - a - t * (c - a), v - b - t * (d - b)))
        if b != d:
            inside ^= ((b > v) != (d > v)) & (u < a + (v - b) * (c - a) / (d - b))
    return np.where(inside, best, -best)


def lay(mask, position, normal):
    """Rework the yellow coverage of the side and top views. `mask` is one float per texel. Returns the shut lines."""
    shut = np.zeros_like(mask)
    x, y, z = np.moveaxis(position, 2, 0)
    views = {'side': (y, z, np.abs(x), normal[:, :, 0] > .12, x > .5), 'top': (y, np.abs(x), z, normal[:, :, 2] > .3, z > .6)}
    edge = .0024  # metres: one painted texel

    def coverage(view, polygon):
        u, v, _, facing, near = views[view]
        us, vs = zip(*polygon)
        box = facing & near & (u > min(us) - .01) & (u < max(us) + .01) & (v > min(vs) - .01) & (v < max(vs) + .01)
        return box, np.clip(distance(u[box], v[box], polygon) / edge + .5, 0, 1)

    for paint, shapes in ((0, CLEAR), (1, FIELDS)):
        for view, polygon in shapes:
            box, weight = coverage(view, polygon)
            mask[box] += weight * (paint - mask[box])
    pillar = np.interp(y, *zip(*SCREEN_EDGE))
    mask[(z > .9) & (y > .13) & (y < 1.1) & (np.abs(x) < pillar) & (normal[:, :, 2] > .55)] = 0  # the screen's black border
    mask[(z > .9) & (y > .3) & (y < .8) & (np.abs(x) > .88)] = 0  # plain mirrors
    for view, paint, points in LINES:
        u, v, out, facing, near = views[view]
        us, vs, half = np.array(points).T
        steps = max(2, int(np.ptp(us) / .025))
        at = np.linspace(us[0], us[-1], steps)
        path = np.c_[at, np.interp(at, us, vs)]
        shown = facing & near
        local = shown & (u > us.min() - .02) & (u < us.max() + .02) & (v > vs.min() - .04) & (v < vs.max() + .04)
        lu, lv, lo = u[local], v[local], out[local]
        depth = []  # the outer skin at each point, so a line keeps its width on a sloping panel
        for a, b in path:
            gap = np.hypot(lu - a, lv - b)
            skin = lo > np.max(lo, where=gap < .012, initial=-9) - .02
            nearest = np.argmin(np.where(skin, gap, np.inf))
            depth.append(lo[nearest] if gap[nearest] < .012 else np.nan)
        depth = np.array(depth)
        good = ~np.isnan(depth)
        path = np.c_[path[good], depth[good]]
        width = np.interp(path[:, 0], us, half) / 1000
        point = np.stack((lu, lv, lo), 1)
        best = np.full(len(point), -np.inf, 'f')
        for a, b, wa, wb in zip(path, path[1:], width, width[1:]):
            t = np.clip((point - a) @ (b - a) / ((b - a) ** 2).sum(), 0, 1)
            gap = np.linalg.norm(point - a - t[:, None] * (b - a), axis=1)
            best = np.maximum(best, wa + t * (wb - wa) - gap)
        weight = np.clip(best / edge + .5, 0, 1)
        if paint == 'gap':
            shut[local] = np.maximum(shut[local], weight)
        else:
            mask[local] += weight * ((paint == 'yellow') - mask[local])
    return shut
