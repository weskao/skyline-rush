"""Body shell owner (SPEC.md "Owners"): hull, arch and aperture cuts, livery, window glass and frames, doors, bumpers.

PRE phase (unscaled x, HALF_W 1.3; build.py fits the width afterwards). Returns the `body` object (the collision hull
bounds.json measures).
"""
from bus_dims import ARCH_R, AXLE_Z, DOORS, FLOOR, HALF_L, HALF_W, HEAD, HUB_Y, ROOF, SILL, BAND_LO, BAND_HI
from bus_geom import box, cut, cylinder, hull, merge, part, side_panel, swoosh


def pre(cols, mats):
    c = cols["SHELL"]
    P, L, G, T = mats["bus_paint"], mats["bus_livery"], mats["bus_glass"], mats["bus_trim"]
    front, rear = -HALF_L, HALF_L
    arches = [cylinder((s * 0.85, HUB_Y, z), (s * 1.5, HUB_Y, z), ARCH_R, ARCH_R, 32) for z in AXLE_Z.values() for s in (-1, 1)]

    body = part("body", c, *hull([
        (front, HALF_W - 0.07, FLOOR + 0.05, ROOF - 0.07, 0.20, 0.08), (front + 0.07, HALF_W, FLOOR, ROOF, 0.22, 0.08),
        (rear - 0.06, HALF_W, FLOOR, ROOF, 0.22, 0.08), (rear, HALF_W - 0.06, FLOOR + 0.04, ROOF - 0.06, 0.20, 0.08),
    ]), P)
    cut(body, c, arches, P)
    cut(body, c, [box(-1.17, 1.17, 0.44, 2.73, front + 0.05, rear - 0.05)], P)
    cut(body, c, [box(-1.4, 1.4, SILL, HEAD, front + 0.35, rear - 0.25)], P)
    cut(body, c, [box(-1.15, 1.15, 1.29, 2.53, front - 0.05, front + 0.12),
                  box(-1.05, 1.05, 2.12, 2.59, rear - 0.12, rear + 0.05)], P)
    cut(body, c, [box(-1.4, -1.12, 0.42, 2.46, z0, z1) for z0, z1 in DOORS], P)

    # Green livery: the front band wraps the corners, each flank carries the swoosh from behind the front wheel aft.
    livery = [box(-HALF_W + 0.07, HALF_W - 0.07, 0.78, 1.29, front - 0.008, front + 0.01),
              box(-HALF_W + 0.06, HALF_W - 0.06, BAND_LO, BAND_HI, rear - 0.01, rear + 0.008),
              side_panel(-1, [(front + 0.07, 0.78), (DOORS[0][0], 0.78), (DOORS[0][0], 1.29), (front + 0.07, 1.29)], 0.006),
              side_panel(1, [(front + 0.07, 0.78), (-4.2, 0.78), (-4.2, 1.29), (front + 0.07, 1.29)], 0.006)]
    livery += [side_panel(s, swoosh(AXLE_Z["f"] + ARCH_R + 0.02, rear - 0.06), 0.006) for s in (-1, 1)]
    band = part("livery", c, *merge(*livery), L)
    cut(band, c, arches + [box(-HALF_W - 0.1, -HALF_W + 0.1, 0.2, 2.6, DOORS[1][0] - 0.03, DOORS[1][1] + 0.03)], L)

    # Frame the apertures and place thin glass just outside them.
    glass = [box(-1.16, 1.16, 1.28, 2.54, front - 0.014, front - 0.009),
             box(-1.06, 1.06, 2.11, 2.60, rear + 0.009, rear + 0.014)]
    trim = [box(-0.86, 0.86, 2.56, 2.90, front - 0.014, front + 0.01),
            box(-0.62, 0.62, 2.50, 2.78, rear - 0.01, rear + 0.016),
            box(-0.30, 0.30, 0.47, 0.60, front - 0.012, front + 0.01)]
    for side in (-1, 1):
        def strip(z0, z1, y0, y1, proud=0.016):
            return side_panel(side, [(z0, y0), (z1, y0), (z1, y1), (z0, y1)], proud)

        bays = [(front + 0.33, rear - 0.23)]
        if side < 0:
            bays = [(front + 0.33, DOORS[0][0]), (DOORS[0][1], DOORS[1][0]), (DOORS[1][1], rear - 0.23)]
            for z0, z1 in DOORS:
                mid = (z0 + z1) / 2
                glass.append(strip(z0, z1, 0.42, HEAD, 0.007))
                trim += [strip(z - 0.026, z + 0.026, 0.40, HEAD + 0.02) for z in (z0, mid, z1)]
                trim += [strip(z0, z1, y, y + 0.052) for y in (0.39, 2.40, HEAD - 0.03)]
        for z0, z1 in bays:
            glass.append(strip(z0, z1, SILL - 0.01, HEAD + 0.01, 0.007))
            trim += [strip(z0, z1, y - 0.033, y + 0.033) for y in (SILL, 2.36, HEAD)]
            trim += [strip(z - 0.026, z + 0.026, SILL, HEAD) for z in (z0, z1)]
        pillars = (-2.93, -1.84, -0.62, 0.67, 2.35, 3.56) if side < 0 else (-3.72, -2.50, -1.23, 0.08, 1.40, 2.68, 3.90)
        trim += [strip(z - 0.038, z + 0.038, SILL, HEAD) for z in pillars]
    trim += [box(-1.18, 1.18, y - 0.025, y + 0.025, front - 0.020, front - 0.005) for y in (1.28, 2.54)]
    trim += [box(x - 0.025, x + 0.025, 1.28, 2.54, front - 0.020, front - 0.005) for x in (-1.16, 1.16)]
    verts, faces = merge(*glass)
    part("glass", cols["NEAR"], verts, faces, G)                   # see-through on LOD0, the cabin behind it
    part("glass_far", cols["FAR"], verts, faces, mats["bus_glass_dark"])   # opaque on LOD1: no cabin is drawn
    part("trim", c, *merge(*trim), T)
    return body
