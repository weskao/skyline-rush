"""Details owner, part 2: the bus wheel, one parametric builder for all four (prop-reuse rule). POST phase, true metres."""
import math

from bus_dims import AXLE_Z, HUB_X, HUB_Y, TYRE_R, TYRE_W
from bus_geom import cylinder, merge, part
from roadster_geom import node

SEGMENTS = 16
# Closed lathe profiles (x along the axle, + = outboard; radius). Tyre: bead, bulged sidewall, shoulder, tread crown at
# exactly TYRE_R (build.py measures wheelRadius from it).
TYRE = [(-0.13, 0.30), (-0.15, 0.39), (-0.12, 0.465), (0.0, TYRE_R), (0.12, 0.465), (0.15, 0.39), (0.13, 0.30)]
# Steel wheels as ref/left.png shows them: a shallow silver dish with ten nuts and a small black cap at the front, a
# deeper dish round a large dark hub at the rear (twin-tyre look from outside).
FRONT = {"dish": [(0.135, 0.305), (0.095, 0.21), (0.095, 0.10), (0.03, 0.10), (0.03, 0.305)],
         "cap": (0.095, 0.118, 0.065), "nuts": 10, "pitch": 0.145}
REAR = {"dish": [(0.135, 0.305), (0.085, 0.24), (0.055, 0.20), (0.055, 0.13), (0.0, 0.13), (0.0, 0.305)],
        "cap": (0.055, 0.095, 0.115), "nuts": 8, "pitch": 0.16}


def lathe(profile, side, n=SEGMENTS):
    """Surface of revolution about the local x axis from a closed (x, r) loop: a closed shell."""
    verts = [(side * x, r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for x, r in profile for k in range(n)]
    m = len(profile)
    faces = [(i * n + k, i * n + (k + 1) % n, ((i + 1) % m) * n + (k + 1) % n, ((i + 1) % m) * n + k) for i in range(m) for k in range(n)]
    return verts, faces


def wheel(name, cols, mats, pivot_pos, side, axle_z, spec):
    """Bus wheel on the playable-car rig: pivot > static `_axle` offset to the bus hub > `_tire` (+ hub cap) and
    `_spin` > `_rim` (SHELL) and `_nuts` (NEAR, hex).

    Knobs: spec["dish"] rim profile, spec["cap"] (x0, x1, radius) of the dark hub cap, spec["nuts"] count,
    spec["pitch"] nut circle radius; side -1/+1 mirrors outboard.
    Variant nodes: <name>, <name>_axle, <name>_tire, <name>_spin, <name>_rim, <name>_nuts.
    Used by: post() below for wheel_fl / wheel_fr (FRONT) and wheel_rl / wheel_rr (REAR).
    """
    c = cols["SHELL"]
    x, y, z = pivot_pos
    pivot = node(name, c, pos=pivot_pos)
    axle = node(name + "_axle", c, pos=(side * HUB_X - x, HUB_Y - y, axle_z - z), parent=pivot)
    x0, x1, r = spec["cap"]
    part(name + "_tire", c, *merge(lathe(TYRE, side), cylinder((side * x0, 0, 0), (side * x1, 0, 0), r, r * 0.92, 8)), mats["bus_tire"], axle)
    spin = node(name + "_spin", c, parent=axle)
    part(name + "_rim", c, *lathe(spec["dish"], side), mats["bus_rim"], spin)
    face = spec["dish"][2][0]
    nuts = []
    for k in range(spec["nuts"]):
        a = 2 * math.pi * k / spec["nuts"]
        cy, cz = spec["pitch"] * math.cos(a), spec["pitch"] * math.sin(a)
        nuts.append(cylinder((side * (face - 0.002), cy, cz), (side * (face + 0.02), cy, cz), 0.017, 0.017, 6))
    part(name + "_nuts", cols["NEAR"], *merge(*nuts), mats["bus_rim"], spin)


def post(cols, mats, wheels, wheel_y):
    for name, (x, z) in wheels.items():
        axle = name[6]
        wheel(name, cols, mats, (x, wheel_y, z), -1 if x < 0 else 1, AXLE_Z[axle], FRONT if axle == "f" else REAR)


assert max(r for _, r in TYRE) == TYRE_R and abs(TYRE[0][0]) < TYRE_W / 2 + 1e-9, "tyre profile must stay inside the contract tyre"
