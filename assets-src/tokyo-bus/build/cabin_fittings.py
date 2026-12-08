"""TOK-BUS-01 cabin fittings (owner G): the yellow handrail species and what hangs on it. POST phase, true metres.

One parametric builder per species (.claude/rules/prop-reuse.md):

- `handrail(points, r, n)`: a polyline tube, open-ended (every end meets a floor, ceiling, wall or fitting).
  Knobs: the path points, tube radius `r`, sides `n` (6 for poles and rails, 4 for hangers and brackets).
- `fitting(p, axis, r, length, n)`: the grey sleeve at a joint or a floor flange.
  Knobs: centre `p`, axis vector, radius, length, sides.
- `strap(x, z, top)`: a hanger rod from `top` down to a low-segment ring (7 x 3) in the y-z plane, as the cutaway
  draws them. Knobs: rail side `x`, position `z`, hanger top `top`, ring radius `R`, tube radius `r`.
- `stop_button(centre, normal)`: a yellow housing with a black push face on the side `normal` points to.
  Knobs: centre, facing (+-x), housing size.

Variant nodes: cabin_poles, cabin_poles_fittings, cabin_straps, stop_buttons, stop_buttons_face (all NEAR).
Used by: cabin.py (wheelchair_area_rail also uses `handrail`).
"""
import math

from bus_dims import CABIN_CEIL, CABIN_FLOOR, CABIN_HALF_W, PLATFORM_Y, PLATFORM_Z, SILL
from bus_geom import box, cylinder, merge, part

W = CABIN_HALF_W
STEP_Y = (CABIN_FLOOR + PLATFORM_Y) / 2     # the one intermediate tread of the two 0.20 m steps
# Seat aisle edges on the floor plan (2+2 seating, aisle 0.65 m); the rail runs over the same line as the poles.
POLE_X = {1: 0.22, -1: -0.43}
POLE_R, RAIL_R, RAIL_Y = 0.017, 0.015, 2.30
RING_Y, RING_R = 2.10, 0.055
DUCT_HALF, DUCT_Y = 0.27, 2.60            # the centre A/C duct (cabin_shell.py) hangs over x +-0.27 down to 2.60
RAIL_Z = (-3.0, 4.15)
# Floor-to-ceiling poles (side, z, base y). +X between the doors from the floor plan; rear ones from the cutaway.
POLES = [(1, -1.46, CABIN_FLOOR), (1, -0.36, CABIN_FLOOR), (1, 0.77, CABIN_FLOOR), (1, 2.13, STEP_Y),
         (1, 2.65, PLATFORM_Y), (1, 3.63, PLATFORM_Y), (1, 4.15, PLATFORM_Y),
         (-1, 2.24, STEP_Y), (-1, 4.15, PLATFORM_Y)]
# Ring positions along the rail: the cutaway's 13 (9 between the doors, 4 over the platform), clear of the poles.
RINGS = (-2.63, -2.19, -2.01, -1.88, -1.32, -1.02, -0.26, 0.20, 0.66, 2.49, 2.79, 3.10, 3.40)


def handrail(points, r, n=6):
    return merge(*[cylinder(a, b, r, r, n, cap=False) for a, b in zip(points, points[1:])])


def fitting(p, axis, r=0.026, length=0.07, n=6):
    h = [a * length / 2 for a in axis]
    return cylinder(tuple(c - d for c, d in zip(p, h)), tuple(c + d for c, d in zip(p, h)), r, r, n, cap=False)


def ring(centre, R=RING_R, r=0.008, m=7, k=3):
    """Torus in the y-z plane (the rail's plane): m segments around, k sides to the tube."""
    x, y, z = centre
    verts = []
    for i in range(m):
        a = 2 * math.pi * i / m
        d = (0.0, math.cos(a), math.sin(a))
        for j in range(k):
            b = 2 * math.pi * j / k
            verts.append((x + r * math.sin(b), y + (R + r * math.cos(b)) * d[1], z + (R + r * math.cos(b)) * d[2]))
    faces = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % m) * k + (j + 1) % k, ((i + 1) % m) * k + j)
             for i in range(m) for j in range(k)]
    return verts, faces


def hanger_top(x):
    return DUCT_Y if abs(x) < DUCT_HALF + 0.02 else CABIN_CEIL


def strap(x, z, top, R=RING_R, r=0.008):
    rod = cylinder((x, top, z), (x, RING_Y + R + r, z), 0.007, 0.007, 4, cap=False)
    return merge(rod, ring((x, RING_Y, z), R, r))


def stop_button(centre, normal, size=(0.05, 0.08, 0.06)):
    x, y, z = centre
    hx, hy, hz = (s / 2 for s in size)
    housing = box(x - hx, x + hx, y - hy, y + hy, z - hz, z + hz)
    fx = x + normal * hx
    face = box(min(fx, fx + normal * 0.004), max(fx, fx + normal * 0.004), y - hy * 0.55, y + hy * 0.35,
               z - hz * 0.6, z + hz * 0.6)
    return housing, face


def door_rail(z, top=1.78):
    """The bent handrail on a middle-door pillar: out of the wall, up, back into the wall."""
    x0, x1 = -W, -W + 0.12
    return handrail([(x0, 0.70, z), (x1, 0.76, z), (x1, top - 0.08, z), (x0, top, z)], RAIL_R)


def build(c, mats):
    poles, joints, straps = [], [], []
    for side, z, base in POLES:
        x = POLE_X[side]
        poles.append(handrail([(x, base, z), (x, CABIN_CEIL, z)], POLE_R))
        joints.append(fitting((x, RAIL_Y, z), (0, 0, 1)))
        joints.append(fitting((x, base + 0.012, z), (0, 1, 0), 0.03, 0.024, 4))
    for side, x in POLE_X.items():
        poles.append(handrail([(x, RAIL_Y, RAIL_Z[0]), (x, RAIL_Y, RAIL_Z[1])], RAIL_R))
        top = hanger_top(x)
        poles.append(handrail([(x, top, RAIL_Z[0] + 0.03), (x, RAIL_Y, RAIL_Z[0] + 0.03)], 0.01, 4))   # end bracket
        joints.append(fitting((x, RAIL_Y, RAIL_Z[0]), (0, 0, 1), 0.02, 0.03))                          # end cap
        straps += [strap(x, z, top) for z in RINGS]
    poles += [door_rail(0.83), door_rail(2.15)]
    pole_ob = part("cabin_poles", c, *merge(*poles), mats["bus_pole"])
    part("cabin_poles_fittings", c, *merge(*joints), mats["bus_rim"], pole_ob)
    part("cabin_straps", c, *merge(*straps), mats["bus_pole"])

    buttons = [((POLE_X[1] - 0.004, 1.40, z), -1) for side, z, _ in POLES if side > 0]
    # Wall buttons sit on the window pillar over the seat backs (cutaway): above the sill, higher over the platform.
    wall_y = {False: SILL + 0.09, True: 1.78}
    buttons += [((-W + 0.025, wall_y[z > PLATFORM_Z], z), 1) for z in (-1.84, -0.62, 3.56)]       # -X wall
    buttons += [((W - 0.025, wall_y[z > PLATFORM_Z], z), -1) for z in (1.97, 3.90)]       # +X wall: wheelchair, rear
    made = [stop_button(p, n) for p, n in buttons]
    ob = part("stop_buttons", c, *merge(*[h for h, _ in made]), mats["bus_pole"])
    part("stop_buttons_face", c, *merge(*[f for _, f in made]), mats["bus_trim"], ob)
