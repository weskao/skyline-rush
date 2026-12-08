"""Cabin structure owner G (SPEC.md "Ownership"): floor, wheel tubs, rear platform and steps, wheelchair area, poles,
rails and straps, stop buttons, ceiling, lights, wall panels, and the chassis underside.

POST phase only (true metres), so poles and rings stay round. Everything is NEAR except `chassis_underside` (SHELL).
Split: cabin_fittings.py (handrail species, straps, stop buttons), cabin_shell.py (ceiling, lights, walls).
References: docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/*.png; decisions in
docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/tok-bus-01-fidelity/cabin/notes.md.
"""
import math

import cabin_fittings
import cabin_shell
from bus_dims import AXLE_Z, CABIN_FLOOR, CABIN_HALF_W, DOORS, FLOOR, HALF_W_TRUE, PLATFORM_Y, PLATFORM_Z
from bus_geom import box, cylinder, extrude, merge, part

W = CABIN_HALF_W
FRONT, REAR = cabin_shell.FRONT, cabin_shell.REAR
TOP = CABIN_FLOOR + 0.004                 # floor covering top, just proud of the body's cut face
STEP_Z = PLATFORM_Z - 0.20                # the lower of the two 0.20 m steps up to the platform
# Wheel tub side profile (dz from the axle, y): clears the 0.56 m arch and the tyre, flat-topped like the floor plan.
TUB = ((-0.64, TOP), (-0.62, 0.78), (-0.52, 0.97), (-0.32, 1.07), (0.32, 1.07), (0.52, 0.97), (0.62, 0.78), (0.64, TOP))
TUB_X = 0.78
WHEELCHAIR = (-0.16, 0.59, 0.87, 1.89)    # floor plate x0, x1, z0, z1 (floor plan, opposite the middle door)
BOARD = (0.78, 1.30, 1.05, 1.85)          # padded backrest board y0, y1, z0, z1 on the right wall


def xprism(poly, x0, x1):
    """A (z, y) side profile swept across x."""
    return extrude([(x0, y, z) for z, y in poly], (x1 - x0, 0, 0))


def flat(poly, y0, y1):
    """A plate lying on the floor from an (x, z) outline."""
    return extrude([(x, y0, z) for x, z in poly], (0, y1 - y0, 0))


def floor(c, mats):
    slab = [box(-W, W, CABIN_FLOOR - 0.015, TOP, FRONT, STEP_Z)]
    edges, plates = [], []
    for i, (z0, z1) in enumerate(DOORS):
        if i == 0:   # the front entry sill and its strip are driver.py front_entry_step/_strip
            continue
        # Door sill: ribbed tread plate across the wall thickness, yellow nosing on the outer edge.
        plates.append(box(-HALF_W_TRUE, -W, CABIN_FLOOR - 0.02, TOP - 0.001, z0, z1))
        edges.append(box(-HALF_W_TRUE, -HALF_W_TRUE + 0.07, TOP - 0.002, TOP + 0.003, z0, z1))
        edges.append(box(-HALF_W_TRUE - 0.004, -HALF_W_TRUE + 0.001, CABIN_FLOOR - 0.05, TOP + 0.003, z0, z1))
        if i == 1:   # the middle door's inner step: ribs across the tread and a second nosing at the floor edge
            plates += [box(x - 0.006, x + 0.006, TOP - 0.001, TOP + 0.004, z0 + 0.03, z1 - 0.03) for x in (-1.16, -1.135)]
            edges.append(box(-W - 0.01, -W + 0.035, TOP, TOP + 0.003, z0, z1))
    ob = part("cabin_floor", c, *merge(*slab), mats["bus_floor"])
    part("cabin_floor_edges", c, *merge(*edges), mats["bus_pole"], ob)
    part("cabin_floor_plates", c, *merge(*plates), mats["bus_rim"], ob)


def wheel_tubs(c, mats):
    tubs = [xprism([(z + dz, y) for dz, y in TUB], s * TUB_X, s * W) for s in (-1, 1) for z in AXLE_Z.values()]
    part("cabin_wheel_tubs", c, *merge(*tubs), mats["bus_trim"])


def rear_platform(c, mats):
    step_y = (CABIN_FLOOR + PLATFORM_Y) / 2
    body = [box(-W, W, CABIN_FLOOR, PLATFORM_Y, PLATFORM_Z, REAR), box(-W, W, CABIN_FLOOR, step_y, STEP_Z, PLATFORM_Z)]
    ob = part("rear_platform", c, *merge(*body), mats["bus_floor"])
    nosings = [box(-W, W, y - 0.004, y + 0.003, z - 0.004, z + 0.05) for y, z in ((step_y, STEP_Z), (PLATFORM_Y, PLATFORM_Z))]
    part("rear_platform_nosings", c, *merge(*nosings), mats["bus_pole"], ob)
    risers = [box(-W, W, y0, y1 - 0.006, z - 0.006, z) for y0, y1, z in
              ((TOP, step_y, STEP_Z), (step_y, PLATFORM_Y, PLATFORM_Z))]
    part("rear_platform_risers", c, *merge(*risers), mats["bus_rim"], ob)


def wheelchair_symbol(cx, cz, s):
    """The access symbol lying on the plate, upright for a reader in the aisle facing +X (symbol up = +X,
    symbol right = +Z): a wheel open at the top right, back, seat, leg with foot, and head."""
    at = lambda u, v: (cx + s * v, cz + s * u)  # noqa: E731
    y0, y1 = TOP, TOP + 0.003
    arc = [math.radians(d) for d in range(100, 381, 40)]
    wheel = [at(0.32 * math.cos(a), -0.2 + 0.32 * math.sin(a)) for a in arc]
    wheel += [at(0.23 * math.cos(a), -0.2 + 0.23 * math.sin(a)) for a in reversed(arc)]
    rect = lambda u0, u1, v0, v1: flat([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], y0, y1)  # noqa: E731
    parts = [flat(wheel, y0, y1), rect(-0.16, -0.05, -0.05, 0.50), rect(-0.16, 0.24, -0.05, 0.06),
             rect(0.16, 0.26, -0.40, 0.06), rect(0.16, 0.40, -0.40, -0.31), rect(-0.18, -0.03, 0.60, 0.75)]
    return merge(*parts)


def wheelchair_area(c, mats):
    y0, y1, z0, z1 = BOARD
    ch = 0.04
    board = xprism([(z0, y0 + ch), (z0 + ch, y0), (z1 - ch, y0), (z1, y0 + ch), (z1, y1 - ch), (z1 - ch, y1),
                    (z0 + ch, y1), (z0, y1 - ch)], W - 0.07, W - 0.002)
    ob = part("wheelchair_area", c, *board, mats["bus_floor"])     # padded grey vinyl in the cutaway and plan
    x0, x1, pz0, pz1 = WHEELCHAIR
    t = 0.025
    plate = [box(x0, x1, TOP - 0.001, TOP + 0.002, pz0, pz0 + t), box(x0, x1, TOP - 0.001, TOP + 0.002, pz1 - t, pz1),
             box(x0, x0 + t, TOP - 0.001, TOP + 0.002, pz0, pz1), box(x1 - t, x1, TOP - 0.001, TOP + 0.002, pz0, pz1),
             wheelchair_symbol((x0 + x1) / 2, (pz0 + pz1) / 2, 0.42)]
    part("wheelchair_area_plate", c, *merge(*plate), mats["bus_rim"], ob)
    xr, rail_y, lo = W - 0.09, 1.42, 0.86
    rail = [cabin_fittings.handrail([(xr, lo, z0 - 0.07), (xr, rail_y, z0 - 0.07), (xr, rail_y, z1 + 0.07),
                                     (xr, lo, z1 + 0.07)], cabin_fittings.RAIL_R)]
    rail += [cylinder((xr, y, z), (W, y, z), 0.01, 0.01, 4, cap=False) for y, z in
             ((lo + 0.02, z0 - 0.07), (lo + 0.02, z1 + 0.07), (rail_y, (z0 + z1) / 2))]
    part("wheelchair_area_rail", c, *merge(*rail), mats["bus_pole"], ob)


def chassis(c, mats):
    """Dark underbody seen under the skirts: frame rails, cross members, a belly pan between the axles, the fuel tank
    (right), two air tanks (left) and the engine sump behind the rear axle. Clear of the lift thrusters at x +-0.79."""
    lo = FLOOR - 0.18
    under = [box(s * 0.42, s * 0.50, lo, FLOOR, -4.2, 4.6) for s in (-1, 1)]
    under += [box(-0.42, 0.42, FLOOR - 0.06, FLOOR, AXLE_Z["f"] + 0.6, AXLE_Z["r"] - 0.6)]
    under += [box(-0.50, 0.50, lo + 0.03, lo + 0.09, z - 0.05, z + 0.05) for z in (-3.6, -0.6, 2.0, 4.1)]
    under.append(extrude([(0.52, FLOOR, -0.6), (0.52, lo + 0.03, -0.6), (0.56, lo - 0.01, -0.6), (0.92, lo - 0.01, -0.6),
                          (0.96, lo + 0.03, -0.6), (0.96, FLOOR, -0.6)], (0, 0, 1.2)))
    under += [cylinder((-0.72, FLOOR - 0.1, z0), (-0.72, FLOOR - 0.1, z0 + 0.9), 0.09, 0.09, 8) for z0 in (-1.0, 0.1)]
    under.append(box(-0.55, 0.55, lo + 0.02, FLOOR, AXLE_Z["r"] + 0.62, 4.55))
    part("chassis_underside", c, *merge(*under), mats["bus_trim"])


def post(cols, mats):
    c = cols["NEAR"]
    floor(c, mats)
    wheel_tubs(c, mats)
    rear_platform(c, mats)
    wheelchair_area(c, mats)
    cabin_fittings.build(c, mats)
    cabin_shell.ceiling(c, mats)
    cabin_shell.walls(c, mats)
    chassis(cols["SHELL"], mats)
