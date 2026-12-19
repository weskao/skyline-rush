"""Driver controls for the Solar cockpit (reference 04 wheel and instruments, 05 pedals): a flat-bottomed wheel
with carbon spokes, a button hub and alloy shift paddles; the binnacle cluster and a separate lap-time display; the
centre switch panel; floor-mounted clutch, brake and throttle with a dead pedal. The displays show the atlas's
standby page (cabin_atlas.py): the GLB carries no live gear, speed or lap value. Game space, like cabin_geom."""
import math

from mathutils import Vector

from cabin_geom import Mesh

STEERING = (-.403, .80, -.43)     # wheel centre: the solar_steering node
PEDALS = (-.403, .30, -1.03)      # brake pad centre: the solar_pedals node
COLUMN = Vector((0, .34, .94))    # column axis toward the driver (20 degrees up, # inferred from reference 04)
RIM_R, RIM_T, FLAT = .155, .014, -.12
DASH_TOP, DASH_Z = .90, (-.92, -.77)        # dash top and its front/rear faces
TUNNEL_TOP, TUNNEL_X = .40, .14


def _ring_point(angle, radius):
    """A point of the wheel rim in node space: angle 0 at 12 o'clock, clockwise seen by the driver."""
    v = Vector((0, .94, -.34))
    return Vector((1, 0, 0)) * math.sin(angle) * radius + v * max(math.cos(angle) * radius, FLAT)


def wheel():
    """Flat-bottomed rim on a square section, yellow 12 o'clock band, three spokes, hub, paddles."""
    m = Mesh()
    loop = [math.radians(a) for a in (-180, -150, -125, -100, -66, -33, -11, 11, 33, 66, 100, 125, 150, 180)]
    n = COLUMN
    for a0, a1 in zip(loop, loop[1:]):
        p0, p1 = _ring_point(a0, RIM_R), _ring_point(a1, RIM_R)
        top = abs(a0 + a1) < 1e-6
        corners = lambda p: [p + p.normalized() * s * RIM_T + n * t * RIM_T for s, t in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        c0, c1 = corners(p0), corners(p1)
        # Faces: driver side, inner, front, outer. The rim region's yellow stripe sits at its middle: the 12
        # o'clock segment maps it onto its driver face, the others stay left of it; its outer face is the band.
        u0, u1 = (.40, .60) if top else (0, .40)
        for i in range(4):
            j = (i + 1) % 4
            region = 'yellow' if top and i == 3 else 'rim'
            fracs = None if region == 'yellow' else ((u0, 0), (u1, 0), (u1, 1), (u0, 1))
            m.face([c0[i], c1[i], c1[j], c0[j]], region, fracs, smooth=True)
    for angle in (math.radians(-90), math.radians(90), math.pi):
        tip = _ring_point(angle, RIM_R - RIM_T)
        side = tip.cross(n).normalized() * .018
        base = tip.normalized() * .045
        m.face([base - side, tip - side, tip + side, base + side], 'carbon')
    m.prism((0, 0, 0), n, .05, .03, 8, 'carbon', cap='hub', phase=math.pi / 8, smooth=False, back=False)
    for side in (-1, 1):
        x = side * .11
        m.box((x - .012, -.02, -.035), (x + .012, .09, -.025), {'*': 'alloy', '+z': 'carbon'}, skip=('-y',))
    return m


def column(m):
    """Steering column from the hub into the dash, in car space (fixed: it does not turn with the wheel)."""
    m.prism(Vector(STEERING) - COLUMN * .02, -COLUMN, .022, .37, 6, 'steel', back=False)


def pedals():
    """Floor plate, three arms and anti-slip pads in pedal-node space (pads at x -.10, 0, +.10)."""
    m = Mesh()
    m.box((-.14, -.14, -.10), (.14, -.13, .02), {'*': 'alloy', '+y': 'plate'}, skip=('-y', '-z'))
    for x, w in ((-.097, .03), (.003, .035), (.103, .03)):
        m.box((x - .008, -.13, .005), (x + .008, -.04, .02), 'alloy', skip=('-y',))
        m.box((x - w, -.05, .02), (x + w, .05, .034), {'*': 'alloy', '+z': 'pedal'}, skip=('-z',))
    return m


def dead_pedal(m):
    """Footrest left of the clutch, angled up to the heel (car space)."""
    x0, x1 = -.665, -.572
    m.face([(x0, .17, -.92), (x1, .17, -.92), (x1, .42, -1.08), (x0, .42, -1.08)], 'deadpedal')


def instruments(m):
    """Binnacle with the driver cluster, lap-time pod and the switch panel on the centre stack (car space)."""
    m.box((-.518, DASH_TOP, -.79), (-.288, 1.025, -.745), {'*': 'carbon', '+z': 'display'}, skip=('-z', '-y'))
    m.box((-.28, DASH_TOP, -.79), (-.12, .935, -.755), 'carbon', skip=('-z', '-y', '+y'))
    m.box((-.28, .935, -.79), (-.12, .975, -.755), {'*': 'carbon', '+z': 'lap'}, skip=('-z', '-y'))
    # Centre stack from the tunnel top to the dash, its rear face leaning back to the driver's eye line.
    t = Vector((0, .922, -.387))
    centre = Vector((0, .8156, -.62))
    lo = centre - t * ((centre.y - TUNNEL_TOP) / t.y)
    hi = centre + t * ((DASH_TOP - centre.y) / t.y)
    a, b = centre - t * .04, centre + t * .04
    x = Vector((TUNNEL_X, 0, 0))
    m.face([lo - x, lo + x, a + x, a - x], 'carbon')
    m.face([a - x, a + x, b + x, b - x], 'switches')
    m.face([b - x, b + x, hi + x, hi - x], 'carbon')
    dash = Vector((0, 0, DASH_Z[1] - hi.z))
    m.face([hi - x, hi + x, hi + x + dash, hi - x + dash], 'carbon')
    for s in (-1, 1):
        foot = Vector((s * TUNNEL_X, TUNNEL_TOP, DASH_Z[1]))
        edge = [lo + s * x, hi + s * x, hi + s * x + dash, foot]
        m.face(edge if s > 0 else list(reversed(edge)), 'carbon')
