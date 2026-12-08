"""TOK-BUS-01 cabin lining (owner G): ceiling, A/C duct and vents, light strips, inner wall panels, rear wall.

POST phase, true metres. NEAR only. Profiles that run along the bus are x-y polygons swept along z (`zprism`).
"""
from bus_dims import CABIN_CEIL, CABIN_FLOOR, CABIN_HALF_W, DOORS, PLATFORM_Y, SILL, WIDTH_SCALE
from bus_geom import box, extrude, merge, part

W = CABIN_HALF_W
FRONT, REAR = -4.95, 4.95                 # the body's cabin cut, 0.05 inside the nose and tail skins
COVE_LOW, COVE_IN = 2.47, 0.58            # cove panel: from the wall above the door heads up to the flat ceiling
COVE_Z = (-4.70, REAR - 0.012)
DUCT_HALF, DUCT_Y = 0.27, 2.60
# Body detail (owner B, body.py): window pillars per side and the rear window aperture, local copies for the seams.
PILLARS = {-1: (-2.93, -1.84, -0.62, 0.67, 2.35, 3.56), 1: (-2.50, -1.23, 0.08, 1.40, 2.68, 3.90)}
REAR_WIN = (1.05 * WIDTH_SCALE, 2.12, 2.59)
# Light strips along the coves, from the cutaway: over the front door, three cabin bays, the middle door, the rear.
LIGHTS = ((-4.05, -3.53), (-2.92, -2.37), (-1.84, -1.11), (-0.21, 0.60), (1.36, 1.68), (2.73, 3.55))
VENTS = ((-3.30, -2.98), (-2.30, -1.98), (-1.00, -0.68), (0.70, 1.02), (2.20, 2.52), (3.70, 4.02))
GRILLES = (-3.4, -1.5, 0.4, 2.4, 4.0)
SEAMS = (-3.65, -2.45, -1.25, -0.05, 1.15, 2.35, 3.55)


def zprism(poly, z0, z1):
    return extrude([(x, y, z0) for x, y in poly], (0, 0, z1 - z0))


def cove_y(x):
    """Underside of the cove panel at distance |x| from the centreline."""
    return COVE_LOW + (W - abs(x)) * (CABIN_CEIL - 0.025 - COVE_LOW) / (W - COVE_IN)


def on_cove(s, x_out, x_in, depth, z0, z1):
    """A strip lying on the cove underside between |x| x_out and x_in, `depth` proud of it."""
    pts = [(x_out, cove_y(x_out) - depth), (x_in, cove_y(x_in) - depth), (x_in, cove_y(x_in) + 0.004),
           (x_out, cove_y(x_out) + 0.004)]
    return zprism([(s * x, y) for x, y in pts], z0, z1)


def ceiling(c, mats):
    panels = [zprism([(-DUCT_HALF, CABIN_CEIL), (-DUCT_HALF, DUCT_Y + 0.04), (-DUCT_HALF + 0.05, DUCT_Y),
                      (DUCT_HALF - 0.05, DUCT_Y), (DUCT_HALF, DUCT_Y + 0.04), (DUCT_HALF, CABIN_CEIL)], -4.2, 4.7)]
    for s in (-1, 1):
        panels.append(zprism([(s * W, COVE_LOW), (s * COVE_IN, CABIN_CEIL - 0.025), (s * COVE_IN, CABIN_CEIL - 0.005),
                              (s * W, COVE_LOW + 0.02)], *COVE_Z))
    ob = part("cabin_ceiling", c, *merge(*panels), mats["bus_paint"])
    dark = [box(s * 0.04, s * 0.20, DUCT_Y - 0.004, DUCT_Y + 0.002, z - 0.22, z + 0.22) for z in GRILLES for s in (-1, 1)]
    dark += [on_cove(s, 0.66, 0.74, 0.004, z0, z1) for s in (-1, 1) for z0, z1 in VENTS]
    dark += [box(-COVE_IN, COVE_IN, CABIN_CEIL - 0.008, CABIN_CEIL, z - 0.007, z + 0.007) for z in SEAMS]
    part("cabin_ceiling_vents", c, *merge(*dark), mats["bus_trim"], ob)
    lights = [on_cove(s, 0.97, 0.83, 0.008, z0, z1) for s in (-1, 1) for z0, z1 in LIGHTS]
    part("cabin_lights", c, *merge(*lights), mats["bus_cabin"])


def wall_runs(side):
    """Stretches of inner wall below the windows: the left wall stops at both doors, the right one at the cab."""
    if side < 0:
        return [(FRONT, DOORS[0][0]), (DOORS[0][1], DOORS[1][0]), (DOORS[1][1], REAR)]
    return [(-3.60, REAR)]


def walls(c, mats):
    kick_top, sill = CABIN_FLOOR + 0.16, SILL - 0.03
    panels, trim = [], []
    for s in (-1, 1):
        x_in, x_mid, x_out = s * (W - 0.012), s * (W - 0.008), s * (W - 0.002)
        for z0, z1 in wall_runs(s):
            lo = PLATFORM_Y if z0 >= DOORS[1][1] else kick_top
            panels.append(box(min(x_mid, x_out), max(x_mid, x_out), lo, sill, z0, z1))
            if z0 < DOORS[1][1]:   # the kick strip runs on the low floor; the platform covers the rest
                trim.append(box(min(x_in, x_out), max(x_in, x_out), CABIN_FLOOR, kick_top, z0, min(z1, DOORS[1][1])))
            trim.append(box(min(s * (W - 0.05), x_out), max(s * (W - 0.05), x_out), sill, SILL, z0, z1))
        trim += [box(min(x_in, x_out), max(x_in, x_out), kick_top, sill, z - 0.006, z + 0.006)
                 for z in PILLARS[s] if any(z0 < z < z1 for z0, z1 in wall_runs(s))]
    # Rear wall: the back panel behind the bench, and the black surround of the rear window.
    xw, y0, y1 = REAR_WIN
    zr0, zr1 = REAR - 0.012, REAR - 0.002
    panels.append(box(-W + 0.01, W - 0.01, PLATFORM_Y, y0 - 0.06, zr0, zr1))
    f = 0.05
    trim += [box(-xw - f, xw + f, y0 - f, y0, zr0 - 0.002, zr1), box(-xw - f, xw + f, y1, y1 + f, zr0 - 0.002, zr1),
             box(-xw - f, -xw, y0, y1, zr0 - 0.002, zr1), box(xw, xw + f, y0, y1, zr0 - 0.002, zr1)]
    ob = part("cabin_walls", c, *merge(*panels), mats["bus_paint"])
    part("cabin_walls_trim", c, *merge(*trim), mats["bus_trim"], ob)
