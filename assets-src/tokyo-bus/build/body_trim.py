"""Body owner, part 2: black window frames, pillars, door frames, the front and rear surrounds, arch lips, step edges,
bumpers and the NEAR panel seams. PRE phase (unscaled x). Bay layouts are measured on ref/left.png and ref/right.png
(notes.md in the evidence folder); the apertures they frame are the contract cuts in body.py.
"""
import math

from bus_dims import ARCH_R, AXLE_Z, DOORS, HALF_L, HUB_Y
from bus_geom import box, extrude, merge, part, plan_corner, side_panel, strip_profile, wrap

TOP, GUTTER = (2.64, 2.79), 2.80        # black top frame of the window band, rain gutter above it
SILL_FRAME, TRANSOM = 1.375, (2.18, 2.22)
# Per flank: (z0, z1) black pillars; (z0, z1, glass bottom) bays (1.68: black lower panel in the rear saloon);
# z of the lower-sash mullions. Left = door side.
LEFT = ([(-3.14, -2.98), (-2.18, -2.10), (-0.87, -0.76), (0.66, 0.84), (2.10, 2.22), (3.15, 3.24), (4.12, 4.21), (4.70, 4.80)],
        [(-2.98, -2.18, 1.48), (-2.10, -0.87, 1.48), (-0.76, 0.66, 1.48), (2.22, 3.15, 1.68), (3.24, 4.12, 1.68), (4.21, 4.70, 1.68)],
        [-1.485, -0.05])
# Right: ref/right.png mapped by its body ends (z = (506.5 - col) / 88.9); its wheels sit 0.3 m off the contract axles,
# so the frames follow the body ends, the arches stay on the axles (notes.md).
RIGHT = ([(-3.41, -3.10), (-1.73, -1.60), (-0.17, -0.05), (1.31, 1.46), (2.77, 2.92), (3.95, 4.10), (4.60, 4.80)],
         [(-3.10, -1.73, 1.48), (-1.60, -0.17, 1.48), (-0.05, 1.31, 1.48), (1.46, 2.77, 1.60), (2.92, 3.95, 1.60), (4.10, 4.60, 1.60)],
         [-0.88, 0.68])
# Vertical skirt and panel seams (z, y0, y1) traced on the side elevations.
SEAMS = [(-0.83, 0.34, 1.375), (-0.42, 0.34, 0.805), (3.92, 0.34, 0.92), (4.80, 0.42, 2.79)]


def _rect(side, z0, z1, y0, y1, proud=0.016):
    return side_panel(side, [(z0, y0), (z1, y0), (z1, y1), (z0, y1)], proud)


def _flank(side, layout):
    """Window band frames on one flank. Returns (shell, near): top frame, pillars and bay sills are the SHELL
    silhouette; the fine transoms and lower-sash mullions are NEAR.
    Knobs: side (-1 left, +1 right), layout = (pillars [(z0, z1)], bays [(z0, z1, glass bottom)], mullions [z]).
    Variant nodes: none of its own; merged into trim (SHELL) and body_seams (NEAR).
    Used by: build() with LEFT and RIGHT."""
    pillars, bays, mullions = layout
    out = [_rect(side, -4.90, 4.80, *TOP)]
    out += [_rect(side, z0, z1, SILL_FRAME, TOP[1]) for z0, z1 in pillars]
    out += [_rect(side, z0, z1, SILL_FRAME, glass_bottom) for z0, z1, glass_bottom in bays]
    runs = []                                       # one transom per run of bays: it crosses the black pillars unseen
    for z0, z1, _ in bays:
        if runs and z0 - runs[-1][1] < 0.3:
            runs[-1][1] = z1
        else:
            runs.append([z0, z1])
    near = [_rect(side, z0, z1, *TRANSOM) for z0, z1 in runs]
    near += [_rect(side, z - 0.02, z + 0.02, 1.48, TRANSOM[0]) for z in mullions]
    return out, near


def _door(z0, z1):
    """A glazed double-leaf door on the left: outer stiles over the cut edges, the leaf split, top and bottom rails,
    the black header (the side board sits on it above the front door). Returns (shell, near): the leaf split and
    bottom rail are NEAR.
    Knobs: z0, z1 (door opening along the body). Variant nodes: none; merged into trim / body_seams.
    Used by: build() for each of DOORS (front and middle)."""
    mid = (z0 + z1) / 2
    out = [_rect(-1, z0 - 0.045, z0 + 0.025, 0.36, TOP[1]), _rect(-1, z1 - 0.06, z1 + 0.012, 0.36, TOP[1]),
           _rect(-1, z0, z1, 2.355, TOP[1]), _rect(-1, z0 - 0.045, z1 + 0.012, 0.30, 0.36)]
    return out, [_rect(-1, mid - 0.035, mid + 0.035, 0.42, 2.505), _rect(-1, z0, z1, 0.42, 0.57)]


def _arch_lip(side, z):
    """Black wheel-arch lip and liner: an annulus sector from the skirt bottom over the arch."""
    angles = [math.radians(-20 + 220 * i / 7) for i in range(8)]
    ring = [(z + r * math.cos(a), HUB_Y + r * math.sin(a)) for r, seq in ((ARCH_R + 0.03, angles), (ARCH_R - 0.012, angles[::-1])) for a in seq]
    return extrude([(side * 1.10, y, zz) for zz, y in ring], (side * 0.216, 0, 0))


def _ends(front_st, rear_st):
    """Front surround (header, lower strip, corner wraps to each flank, windscreen divider) and the rear window frame,
    its black backing round the contract aperture, the board backing."""
    front, rear = -HALF_L, HALF_L
    out = [box(-1.12, 1.12, 2.45, 2.84, front - 0.012, front + 0.004),
           strip_profile(-1.12, 1.12, [(front, 2.80), (front, 2.84), (-4.987, 2.894), (-4.965, 2.92)], 0.012),
           box(-1.12, 1.12, 1.20, 1.36, front - 0.012, front + 0.004),
           box(-0.022, 0.022, 1.36, 2.45, front - 0.024, front - 0.004)]
    for side, z_side in ((-1, DOORS[0][0] - 0.045), (1, -4.48)):
        path = [(side * x, z) for x, z in plan_corner(front_st[:4], 1.12, z_side, both=False)]
        out.append(wrap(path, 1.20, 2.78, 0.012))
    out.append(_rect(1, -4.56, -4.38, 1.375, TOP[1]))                     # driver's window: front stile, header, sill, mullion
    out += [_rect(1, -4.48, -3.12, 2.52, TOP[1]), _rect(1, -4.48, -3.12, SILL_FRAME, 1.51), _rect(1, -3.995, -3.925, 1.51, 2.52)]
    out += [box(-1.14, 1.14, 2.66, 2.72, rear, rear + 0.018), box(-1.14, 1.14, 1.86, 1.92, rear, rear + 0.018)]
    out += [box(s * 1.11, s * 1.14, 1.86, 2.72, rear, rear + 0.018) for s in (-1, 1)]
    out += [box(-1.11, 1.11, 1.92, 2.12, rear - 0.004, rear + 0.006), box(-1.11, 1.11, 2.59, 2.66, rear - 0.004, rear + 0.006)]
    out += [box(s * 1.05, s * 1.11, 2.12, 2.59, rear - 0.004, rear + 0.006) for s in (-1, 1)]
    out.append(box(-0.62, 0.62, 2.50, 2.78, rear - 0.01, rear + 0.016))
    out.append(box(-0.54, -0.33, 0.38, 0.48, front - 0.032, front - 0.02))   # black slot in the front bumper
    return out


def _bumpers(front_st, rear_st):
    """Cream wrap-round bumpers and the raised number-plate panels."""
    front, rear = -HALF_L, HALF_L
    return [wrap(plan_corner(front_st[:4], 0, -4.62), 0.29, 0.60, 0.025),
            wrap(plan_corner(rear_st[:4], 0, 4.55), 0.40, 0.60, 0.035),
            box(-0.23, 0.19, 0.35, 0.55, front - 0.031, front - 0.02), box(0.31, 0.52, 0.38, 0.48, front - 0.029, front - 0.02),
            box(-0.25, 0.26, 0.58, 0.755, rear, rear + 0.012)]


def _seams():
    """NEAR: hairline panel seams (sides, bumper splits, rear engine lid and corner panels) and the rain gutters."""
    front, rear = -HALF_L, HALF_L
    out = []
    for side in (-1, 1):
        out += [_rect(side, z - 0.004, z + 0.004, y0, y1, 0.003) for z, y0, y1 in SEAMS]
        out.append(_rect(side, -4.86, 4.80, GUTTER, GUTTER + 0.014, 0.022))
        out.append(box(side * 0.662, side * 0.67, 0.30, 0.59, front - 0.029, front - 0.02))
        out += [box(side * 1.126, side * 1.134, 0.60, 1.675, rear, rear + 0.003), box(side * 0.956, side * 0.964, 0.63, 1.675, rear, rear + 0.003)]
    out += [box(-1.134, 1.134, 1.671, 1.679, rear, rear + 0.003), box(-0.964, 0.964, 0.626, 0.634, rear, rear + 0.003)]
    return out


def build(cols, mats, front_st, rear_st):
    c, T = cols["SHELL"], mats["bus_trim"]
    trim, near = _ends(front_st, rear_st), _seams()
    for shell, fine in [_flank(-1, LEFT), _flank(1, RIGHT)] + [_door(z0, z1) for z0, z1 in DOORS]:
        trim, near = trim + shell, near + fine
    trim += [_arch_lip(s, z) for z in AXLE_Z.values() for s in (-1, 1)]
    part("trim", c, *merge(*trim), T)
    part("step_edges", c, *merge(*[_rect(-1, z0 - 0.045, z1 + 0.012, 0.36, 0.41, 0.018) for z0, z1 in DOORS]), mats["bus_pole"])
    part("bumpers", c, *merge(*_bumpers(front_st, rear_st)), mats["bus_paint"])
    part("body_seams", cols["NEAR"], *merge(*near), T)
