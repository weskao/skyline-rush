"""Exterior details owner (SPEC.md "Owners"): mirrors, wipers, grilles, roof A/C, panel seams, underbody, wheels.

pre(): PRE phase (unscaled x). post(): POST phase, true metres (wheels on the playable-car rig contract).
"""
import math

from bus_dims import AC_TOP, AXLE_Z, HALF_L, HUB_X, HUB_Y, ROOF, TYRE_R, TYRE_W
from bus_geom import box, cylinder, hull, merge, part, side_panel
from roadster_geom import node
from roadster_parts import WHEELS, WHEEL_Y


def pre(cols, mats):
    c, front = cols["SHELL"], -HALF_L
    trim, mirrors = [], []
    for side in (-1, 1):
        grille = 4.12 if side < 0 else 4.32
        trim += [side_panel(side, [(grille, y0), (4.75, y0), (4.75, y0 + 0.03), (grille, y0 + 0.03)], 0.013)
                 for y0 in (0.51 + i * 0.080 for i in range(8))]
        trim.append(box(side * 0.64, side * 1.14, 0.57, 0.81, front - 0.006, front + 0.01))
        trim.append(cylinder((side * 1.21, 2.63, front + 0.04), (side * 1.50, 2.52, front - 0.30), 0.024, 0.024, 6))
        trim.append(box(side * 1.39, side * 1.61, 1.97, 2.52, front - 0.34, front - 0.26))
        mirrors.append(box(side * 1.414, side * 1.586, 2.004, 2.486, front - 0.261, front - 0.251))
        trim.append(cylinder((side * 0.97, 1.32, front - 0.023), (side * 0.30, 1.86, front - 0.023), 0.018, 0.012, 4))
    part("mirror_lenses", c, *merge(*mirrors), mats["bus_mirror"])
    part("exterior_trim", c, *merge(*trim), mats["bus_trim"])
    # Roof air-conditioning unit, 2.85 m to 6.13 m behind the nose, with its two intake grille banks.
    part("roof_unit", c, *hull([(-2.15, 0.70, ROOF - 0.05, AC_TOP - 0.06, 0.10, 0.02), (-2.0, 0.82, ROOF - 0.05, AC_TOP, 0.12, 0.02),
                                (0.98, 0.82, ROOF - 0.05, AC_TOP, 0.12, 0.02), (1.13, 0.70, ROOF - 0.05, AC_TOP - 0.06, 0.10, 0.02)]), mats["bus_paint"])
    part("roof_grilles", c, *merge(*[box(x0, x0 + 0.42, AC_TOP - 0.004, AC_TOP + 0.006, z0, z0 + 1.0)
                                     for x0 in (-0.60, 0.18) for z0 in (-1.75, -0.45)]), mats["bus_trim"])


def post(cols, mats):
    """Wheels: contract pivot > static axle offset out to the bus hub > spin node (tests/crimson-gt-model.test.js).
    Wheel meshes use only bus_tire and bus_rim (one runtime draw each per axle)."""
    c = cols["SHELL"]
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        pivot = node(name, c, pos=(x, WHEEL_Y, z))
        axle = node(name + "_axle", c, pos=(side * HUB_X - x, HUB_Y - WHEEL_Y, AXLE_Z[name[6]] - z), parent=pivot)
        part(name + "_tire", c, *cylinder((-TYRE_W / 2, 0, 0), (TYRE_W / 2, 0, 0), TYRE_R, TYRE_R, 24), mats["bus_tire"], axle)
        spin = node(name + "_spin", c, parent=axle)
        out = side * TYRE_W / 2
        part(name + "_rim", c, *merge(cylinder((out - side * 0.05, 0, 0), (out + side * 0.004, 0, 0), 0.29, 0.27, 24),
                                      cylinder((out, 0, 0), (out + side * 0.03, 0, 0), 0.11, 0.09, 12)), mats["bus_rim"], spin)
        part(name + "_nuts", c, *merge(*[cylinder((out, 0.17 * math.cos(a), 0.17 * math.sin(a)), (out + side * 0.016, 0.17 * math.cos(a), 0.17 * math.sin(a)), 0.022, 0.022, 4)
                                         for a in [math.pi * 2 * i / 6 for i in range(6)]]), mats["bus_rim"], spin)
