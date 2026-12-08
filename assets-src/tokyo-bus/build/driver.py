"""Driver area and front entry owner (SPEC.md "Ownership", owner E): RHD steering wheel and column, dashboard,
instrument cluster, switch panels, vents, pedals, interior mirrors, roller-blind housing, the raised driver
platform, the partition and guard around the driver, the fare box (運賃箱), the IC card reader, and the front-entry
sill, edge strip and grab rails. Everything is NEAR (LOD0 only) and built in POST, in true metres, so the wheel and
the rails stay round.

Layout from bus-interior/driver-and-front-entry.png (forms), overhead-floor-plan.png (where each part stands) and
longitudinal-cutaway.png (heights, the door-jamb poles); see the evidence folder's notes.md for every call made.
The driver seat is the seat owner's, at (DRIVER_X, DRIVER_FLOOR, DRIVER_SEAT_Z): nothing here enters its box
x EDGE..CABIN_HALF_W, z WHEEL_Z + 0.30..PART_Z.
"""
import math

from mathutils import Vector

from bus_dims import CABIN_FLOOR, CABIN_HALF_W, DOORS, DRIVER_FLOOR, DRIVER_X, FLOOR, HALF_L, HALF_W_TRUE
from bus_geom import box, cylinder, extrude, merge, part

WALL = CABIN_HALF_W            # inner wall face
FRONT = -HALF_L + 0.05         # inner face of the front wall (body.py cabin cut)
SCREEN_LO = 1.29               # windscreen lower edge (body.py aperture), the dash stays below it
EDGE = 0.20                    # the driver platform's aisle edge and the gate line (floor plan)
FARE_X = (-0.20, 0.18)         # fare box across x: on the cabin floor, between the guard and the gate line
PART_Z = -3.48                 # partition behind the driver seat
HUB = Vector((DRIVER_X, 1.24, -4.58))   # wheel hub (bus_dims: z -4.58); height from the cutaway, 0.64 above the platform
TILT = math.radians(25)        # wheel plane from horizontal: the large near-flat bus wheel
WHEEL_R = 0.245
RAIL_R, TUBE_R = 0.016, 0.014  # yellow grab rails, stainless partition tubes
DOOR_Z0, DOOR_Z1 = DOORS[0]

# Side profiles (z, y), extruded across x.
DASH = [(FRONT, DRIVER_FLOOR), (FRONT, SCREEN_LO - 0.02), (-4.76, 1.19), (-4.71, 1.13), (-4.70, 0.95),
        (-4.76, 0.84), (-4.80, DRIVER_FLOOR)]   # top rises to the windscreen: no wall shows between them
WING = [(FRONT, CABIN_FLOOR), (FRONT, SCREEN_LO - 0.02), (-4.88, 1.20), (-4.56, 1.06), (-4.50, 1.00),
        (-4.50, CABIN_FLOOR)]


def obox(c, axes, half):
    """Oriented box: centre, three unit axes, half sizes."""
    c = Vector(c)
    a, b, d = (Vector(v) * h for v, h in zip(axes, half))
    return extrude([tuple(p) for p in (c - a - b - d, c + a - b - d, c + a + b - d, c - a + b - d)], tuple(2 * d))


def prism(x0, x1, profile):
    return extrude([(x0, y, z) for z, y in profile], (x1 - x0, 0, 0))


def fillet(points, r, m=3):
    """Round every interior corner of a polyline with m points (an int, or one per corner) on a quadratic arc of
    about radius r. m=2 is a chamfer: enough where a rail turns into a wall or a cabinet."""
    pts = [Vector(p) for p in points]
    ms = [m] * (len(pts) - 2) if isinstance(m, int) else m
    out = [pts[0]]
    for a, p, b, m in zip(pts, pts[1:], pts[2:], ms):
        u, v = (a - p), (b - p)
        half = u.angle(v) / 2
        d = min(r / max(math.tan(half), 1e-3), u.length / 2, v.length / 2)
        p0, p2 = p + u.normalized() * d, p + v.normalized() * d
        out += [p0 * (1 - t) ** 2 + p * 2 * t * (1 - t) + p2 * t * t for t in (i / (m - 1) for i in range(m))]
    return out + [pts[-1]]


def tube(points, r, n=8, closed=False):
    """A round tube along a polyline, rings carried by parallel transport (no twist); open ends sit in walls."""
    pts = [Vector(p) for p in points]
    k, verts, u = len(pts), [], None
    for i, p in enumerate(pts):
        prev = pts[(i - 1) % k] if closed or i else p
        nxt = pts[(i + 1) % k] if closed or i < k - 1 else p
        t = (nxt - prev).normalized()
        if u is None:
            u = t.cross(Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 1, 0)))
        u = (u - t * u.dot(t)).normalized()
        v = t.cross(u)
        verts += [tuple(p + (u * math.cos(2 * math.pi * j / n) + v * math.sin(2 * math.pi * j / n)) * r)
                  for j in range(n)]
    faces = []
    for s in range(k if closed else k - 1):
        a, b = s * n, (s + 1) % k * n
        faces += [(a + j, a + (j + 1) % n, b + (j + 1) % n, b + j) for j in range(n)]
    return verts, faces


def rail(points, r=RAIL_R, bend=0.07, m=3):
    return tube(fillet(points, bend, m), r, 8)


def wheel_frame():
    """Unit axes of the wheel: across (x), in-plane toward the windscreen and up (t), normal toward the driver (n)."""
    x = Vector((1, 0, 0))
    t = Vector((0, math.sin(TILT), -math.cos(TILT)))
    return x, t, x.cross(t)


def _platform(c, mats):
    top = part("driver_platform", c, *box(EDGE, WALL, CABIN_FLOOR, DRIVER_FLOOR, FRONT, PART_Z + 0.03),
               mats["bus_floor"])
    nosing = [box(EDGE - 0.006, EDGE + 0.03, DRIVER_FLOOR - 0.03, DRIVER_FLOOR + 0.004, FRONT + 0.25, PART_Z + 0.03),
              box(EDGE, WALL, DRIVER_FLOOR - 0.03, DRIVER_FLOOR + 0.004, PART_Z + 0.006, PART_Z + 0.036)]
    part("driver_platform_edge", c, *merge(*nosing), mats["bus_rim"], top)


def _wheel(c, mats, station):
    x, t, n = wheel_frame()
    ring = [HUB + (x * math.cos(a) + t * math.sin(a)) * WHEEL_R for a in (2 * math.pi * i / 18 for i in range(18))]
    parts = [tube(ring, 0.017, 6, closed=True),
             cylinder(tuple(HUB - n * 0.02), tuple(HUB + n * 0.035), 0.085, 0.075, 10)]   # horn pad
    for ang, w in ((0.0, 0.035), (math.pi, 0.035), (-math.pi / 2, 0.05)):   # three spokes: left, right, down
        d = x * math.cos(ang) + t * math.sin(ang)
        parts.append(obox(tuple(HUB + d * 0.16), (d, d.cross(n).normalized(), n), (0.085, w, 0.008)))
    base = HUB - n * 0.30
    parts += [cylinder(tuple(base), tuple(HUB - n * 0.02), 0.042, 0.034, 10, cap=False),   # ends hidden
              obox(tuple(base + n * 0.04), (x, t, n), (0.07, 0.06, 0.05))]        # column shroud
    part("driver_station_wheel", c, *merge(*parts), mats["bus_trim"], station)


def _cluster(c, mats, station):
    """Binnacle with two dials and a centre display, as the reference draws it through the wheel."""
    hood = [box(DRIVER_X - 0.28, DRIVER_X + 0.28, 1.12, 1.30, FRONT, -4.86),   # sunk in the dash, under the screen line
            box(DRIVER_X - 0.30, DRIVER_X + 0.30, 1.29, 1.32, -4.93, -4.80)]
    part("driver_station_cluster", c, *merge(*hood), mats["bus_trim"], station)
    bezels = []   # chrome rings; the dark dial face is the binnacle's own face behind them
    for dx, r in ((-0.11, 0.058), (0.07, 0.068)):
        p = (DRIVER_X + dx, 1.215, -4.86)
        bezels.append(cylinder(p, (p[0], p[1], -4.845), r + 0.008, r + 0.006, 16, cap=False))
    return bezels, [box(DRIVER_X + 0.17, DRIVER_X + 0.25, 1.18, 1.26, -4.862, -4.856)]   # centre display


def _dash_details():
    """Vents, switch panels and buttons (bus_rim), screens (bus_mirror) on the dash face and the wing."""
    bright, screens, slabs = [], [], []
    for x0, y0, z in ((DRIVER_X - 0.31, 1.03, -4.705), (DRIVER_X + 0.21, 1.03, -4.705)):
        bright.append(box(x0, x0 + 0.10, y0, y0 + 0.07, z - 0.006, z + 0.006))
        slabs.append(box(x0 + 0.012, x0 + 0.088, y0 + 0.012, y0 + 0.058, z, z + 0.010))
    for x0, cols in ((DRIVER_X - 0.26, 3), (DRIVER_X + 0.14, 2)):                     # switch panels by the column
        slabs.append(box(x0, x0 + 0.04 * cols + 0.02, 0.86, 0.99, -4.71, -4.69))
        bright += [box(x0 + 0.015 + 0.04 * i, x0 + 0.045 + 0.04 * i, y, y + 0.03, -4.69, -4.682)
                   for i in range(cols) for y in (0.875, 0.94)]
    x, s = Vector((1, 0, 0)), Vector((0, -0.14, 0.32)).normalized()                    # the wing's sloped top
    n = s.cross(x)
    screens.append(obox((-0.04, 1.165, -4.79), (x, s, n), (0.07, 0.045, 0.004)))      # wing display
    return bright, screens, slabs


def _mirrors():
    """Interior mirrors: the centre rear-view mirror and one on each A-pillar, on stalks."""
    housings, glass, stalks = [], [], []
    for xc, yc, w, h, root in ((0.0, 2.40, 0.20, 0.065, (0.0, 2.53, -4.90)),
                               (-0.98, 2.06, 0.065, 0.11, (-1.10, 2.22, -4.86)),
                               (0.98, 2.06, 0.065, 0.11, (1.10, 2.22, -4.86))):
        z = -4.82
        housings.append(box(xc - w, xc + w, yc - h, yc + h, z - 0.02, z + 0.02))
        glass.append(box(xc - w + 0.008, xc + w - 0.008, yc - h + 0.008, yc + h - 0.008, z + 0.02, z + 0.026))
        stalks.append(tube([root, (xc, yc + h - 0.01, z - 0.01)], 0.010, 6))
    return housings, glass, stalks


def _station(c, mats):
    station = part("driver_station", c, *merge(prism(EDGE, WALL, DASH), prism(-0.28, EDGE, WING),
                                               box(0.12, 1.02, 2.47, 2.55, FRONT, -4.86)), mats["bus_trim"])
    _wheel(c, mats, station)
    bezels, faces = _cluster(c, mats, station)
    bright, screens, slabs = _dash_details()
    housings, glass, stalks = _mirrors()
    pedals = [obox((px, 0.70, -4.64), ((1, 0, 0), (0, 0.80, -0.60), (0, 0.60, 0.80)), (w, 0.10, 0.012))
              for px, w in ((DRIVER_X - 0.05, 0.06), (DRIVER_X + 0.16, 0.035))]
    part("driver_station_panels", c, *merge(*slabs, *housings, *stalks), mats["bus_trim"], station)
    part("driver_station_bright", c, *merge(*bezels, *bright, *pedals), mats["bus_rim"], station)
    part("driver_station_screens", c, *merge(*faces, *screens, *glass), mats["bus_mirror"], station)


def _fare_box(c, mats):
    """運賃箱: stainless cabinet on the cabin floor beside the driver, black head, clear coin hopper on top."""
    (x0, x1), z0, z1 = FARE_X, -4.48, -4.12
    cab = [box(x0, x1, CABIN_FLOOR, 1.00, z0, z1)]
    fb = part("fare_box", c, *merge(*cab), mats["bus_rim"])
    head = [box(x0 - 0.01, x1 + 0.01, 1.00, 1.15, z0 - 0.01, z1 + 0.01),
            box(x0 - 0.008, x0 + 0.004, 0.62, 0.66, z0 + 0.06, z1 - 0.06),          # coin-return tray
            box(x0 - 0.004, x0 + 0.002, 0.95, 0.958, z0, z1),                        # cabinet lid seam
            box(x0 - 0.004, x0 + 0.002, CABIN_FLOOR, 0.52, z0, z1),                  # kick band
            box(x0 + 0.03, x1 - 0.12, 1.15, 1.165, z0 + 0.02, z0 + 0.25)]            # hopper base
    part("fare_box_head", c, *merge(*head), mats["bus_trim"], fb)
    slot = [box(x0 - 0.016, x0 - 0.008, 1.06, 1.08, z0 + 0.08, z1 - 0.08)]           # note slot bezel
    part("fare_box_slot", c, *merge(*slot), mats["bus_mirror"], fb)
    part("fare_box_hopper", c, *box(x0 + 0.04, x1 - 0.13, 1.165, 1.31, z0 + 0.03, z0 + 0.24), mats["bus_glass"], fb)


def _ic_reader(c, mats):
    """IC card reader on the fare box head's rear corner, its face tilted up toward boarding passengers."""
    n = Vector((-0.15, 0.30, 0.94)).normalized()           # face normal: near upright, facing the boarding queue
    x = Vector((0, 1, 0)).cross(n).normalized()
    up = n.cross(x)
    centre = Vector((FARE_X[1] - 0.10, 1.27, -4.19))
    body = [obox(tuple(centre), (x, up, n), (0.075, 0.095, 0.025)),
            box(centre.x - 0.06, centre.x + 0.06, 1.15, 1.20, -4.26, -4.15)]       # stem on the head
    reader = part("ic_reader", c, *merge(*body), mats["bus_trim"])
    face = centre + n * 0.026
    part("ic_reader_screen", c, *obox(tuple(face + up * 0.01), (x, up, n), (0.058, 0.065, 0.002)),
         mats["bus_mirror"], reader)
    ring = cylinder(tuple(face + up * 0.01), tuple(face + up * 0.01 + n * 0.006), 0.034, 0.034, 12, cap=False)
    part("ic_reader_ring", c, *ring, mats["bus_rim"], reader)


def _partition(c, mats):
    """Stainless guard with glass on the dash wing, the gate beside the seat and the panel behind it."""
    gx, wz0, wz1 = -0.29, -4.90, -4.50     # guard on the aisle face of the dash wing, ahead of the fare box
    tubes = [rail([(gx, 1.02, wz0), (gx, 1.56, wz0), (gx, 1.56, wz1), (gx, 1.02, wz1)], TUBE_R, 0.08),
             rail([(EDGE, CABIN_FLOOR, -4.08), (EDGE, 0.96, -4.08), (EDGE, 0.96, PART_Z)], TUBE_R, 0.06),
             rail([(EDGE, DRIVER_FLOOR, PART_Z), (EDGE, 1.48, PART_Z), (WALL, 1.48, PART_Z)], TUBE_R, 0.18)]
    panels = [box(gx - 0.01, gx + 0.012, CABIN_FLOOR, 1.02, wz0, wz1),           # low panels: the seat stays in view
              box(EDGE - 0.012, EDGE + 0.012, DRIVER_FLOOR, 0.92, -4.06, PART_Z),
              box(EDGE, WALL, DRIVER_FLOOR, 1.00, PART_Z - 0.012, PART_Z + 0.012)]
    ob = part("driver_partition", c, *merge(*tubes, *panels), mats["bus_rim"])
    clear = [box(gx - 0.005, gx + 0.005, 1.04, 1.52, wz0 + 0.03, wz1 - 0.03)]
    part("driver_partition_glass", c, *merge(*clear), mats["bus_glass"], ob)


def _entry(c, mats):
    """Front-door sill with its yellow edge strip, and the grab rails the references draw at the front entry."""
    x_out, x_in = -HALF_W_TRUE + 0.008, -WALL + 0.04
    step = part("front_entry_step", c, *box(x_out, x_in, FLOOR + 0.06, CABIN_FLOOR, DOOR_Z0 + 0.01, DOOR_Z1 - 0.01),
                mats["bus_floor"])
    part("front_entry_strip", c, *box(x_out - 0.004, x_out + 0.06, FLOOR + 0.04, CABIN_FLOOR + 0.005,
                                      DOOR_Z0 + 0.01, DOOR_Z1 - 0.01), mats["bus_pole"], step)
    px, fz = -WALL + 0.14, -4.12 + 0.07          # fz: the fare box's rear face plus the rail's stand-off
    fx0, fx1 = FARE_X[0] - 0.04, FARE_X[1] - 0.02   # right leg clears the gate post at EDGE
    rails = [
        rail([(-0.92, 0.92, FRONT), (-0.92, 0.92, FRONT + 0.08), (-0.92, 1.30, FRONT + 0.08),
              (-0.42, 1.30, FRONT + 0.08), (-0.42, 0.92, FRONT + 0.08), (-0.42, 0.92, FRONT)], bend=0.06, m=(2, 3, 3, 2)),
        rail([(fx0, CABIN_FLOOR, fz), (fx0, 0.95, fz), (fx1, 0.95, fz), (fx1, CABIN_FLOOR, fz)],
             bend=0.07),                                                           # inverted U across the rear face
    ]
    for z, z_top in ((-4.12, DOOR_Z0 + 0.17), (-3.45, DOOR_Z1 - 0.15)):   # door-jamb poles with the cutaway's joggle
        rails.append(rail([(px, CABIN_FLOOR, z), (px, 1.32, z), (px - 0.04, 1.50, z_top), (px - 0.04, 2.20, z_top),
                           (-WALL, 2.20, z_top)], bend=0.10, m=(3, 3, 2)))
    rails_ob = part("front_entry_rails", c, *merge(*rails), mats["bus_pole"])
    feet = [cylinder((x, CABIN_FLOOR, z), (x, CABIN_FLOOR + 0.11, z), 0.026, 0.022, 8, cap=False)   # floor sleeves
            for x, z in ((px, -4.12), (px, -3.45), (fx0, fz), (fx1, fz))]
    part("front_entry_feet", c, *merge(*feet), mats["bus_rim"], rails_ob)


def post(cols, mats):
    c = cols["NEAR"]
    _platform(c, mats)
    _station(c, mats)
    _fare_box(c, mats)
    _ic_reader(c, mats)
    _partition(c, mats)
    _entry(c, mats)
