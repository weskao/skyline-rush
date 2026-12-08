"""Cabin structure owner (SPEC.md "Owners"): floor, wheel housings, aisle, rear platform and steps, poles, straps,
stop buttons, wall and ceiling panels, A/C ducts, LED lights, info displays, door mechanisms and inner panels, ramp,
engine bay (MASTER) and chassis. Everything here is NEAR (LOD0 only) unless it is MASTER.
"""
from bus_dims import AXLE_Z, DOORS
from bus_geom import box, cylinder, merge, part


def pre(cols, mats):
    c, rails, lights = cols["NEAR"], [], []
    for x in (-0.69, 0.69):
        for z in (-2.9, -0.5, 2.35, 4.05):
            rails.append(box(x - 0.016, x + 0.016, 0.47, 2.62, z - 0.016, z + 0.016))
            lights.append(box(x - 0.10, x + 0.10, 2.65, 2.68, z - 0.32, z + 0.32))
        rails.append(box(x - 0.018, x + 0.018, 2.35, 2.39, -3.1, 4.35))
        for z in (-2.65, -1.55, -0.4, 2.7, 3.55):
            rails.append(box(x - 0.012, x + 0.012, 2.22, 2.36, z - 0.012, z + 0.012))
            rails.append(cylinder((x, 2.19, z - 0.038), (x, 2.19, z + 0.038), 0.014, 0.014, 4))
    for z0, z1 in DOORS:
        rails.append(box(-1.25, -1.05, 0.435, 0.469, z0 + 0.08, z1 - 0.08))
        rails += [box(-0.99, -0.95, 0.47, 1.66, z - 0.022, z + 0.022) for z in (z0 + 0.13, z1 - 0.13)]
    tubs = [box(side * 0.83, side * 1.175, 0.44, 1.07, z - 0.55, z + 0.55) for side in (-1, 1) for z in AXLE_Z.values()]
    part("cabin_wheel_tubs", c, *merge(*tubs), mats["bus_trim"])
    part("cabin_rails", c, *merge(*rails), mats["bus_pole"])
    part("cabin_windows", c, *merge(*lights), mats["bus_cabin"])
