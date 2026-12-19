"""One racing bucket for both Solar seats (reference 01 seat, 02 mounts): a thin one-piece carbon shell with
head wings, lumbar and thigh bolsters, shoulder, waist and crotch harness openings, a removable quilted pad with
yellow stitching, side mounting plates with lightening holes and bolts, quick-release latch and a six-point
harness. Built in seat space: x across the seat from its centre line, y up, -z forward, origin at the seat
node (SEAT_NODE above the floor plane). Sizes are measured against the cabin (floor .16 m, tunnel and door
sill) or inferred from a GT3 bucket where the references show no scale (# inferred)."""
from cabin_geom import Mesh

SEAT_NODE = (.30, .14)          # node height and depth in the car; x is +-.403 (door-fit seatCenterX .41)
W = .178                        # shell half width: bolsters, wings and back edge
PLATE_X, PLATE_T = .186, (.16, .31)
SLOT_U, SLOT_Y = (.06, .11), (.815, .865)   # shoulder belt slots
HOLE_Z, HOLE_Y = (.21, .27), (.44, .50)     # waist (lap belt) holes in the hip bolsters
CROTCH_U, CROTCH_Z = .02, (-.15, -.09)


def z_front(y):
    """Front of the back pad: reclined 12.4 degrees (# inferred from reference 01's side view)."""
    return .34 + (y - .40) * .22


def bow(u):
    return .03 * (u / W) ** 2


def lerp_table(table, y):
    for (y0, v0), (y1, v1) in zip(table, table[1:]):
        if y <= y1:
            return v0 + (v1 - v0) * max(0.0, (y - y0) / (y1 - y0))
    return table[-1][1]


# Leading edge of the side shell by height: thigh bolster, hip rise, lumbar bolster, head wing.
SIDE_FRONT = [(.28, -.24), (.50, -.24), (.56, .02), (.64, .20), (.90, .30), (.95, .36), (1.10, .38)]
REAR = lambda y: z_front(y) + .04 - bow(W)


def back_shell(m):
    """Carbon back with two shoulder slots, bowed so its edges meet the side shells."""
    cuts = [-W, -SLOT_U[1], -SLOT_U[0], SLOT_U[0], SLOT_U[1], W]
    rows = [.33, SLOT_Y[0], SLOT_Y[1], 1.10]
    slot = lambda s, t: SLOT_U[0] < abs(s) < SLOT_U[1] and SLOT_Y[0] < t < SLOT_Y[1]
    m.sheet(lambda s, t: (s, t, z_front(t) + .04 - bow(s)), cuts, rows, 'carbon', lambda s, t: not slot(s, t))


def back_pad(m):
    """Removable quilted pad on the back, 35 mm thick, slotted with the shell."""
    cuts = [-.13, -SLOT_U[1], -SLOT_U[0], SLOT_U[0], SLOT_U[1], .13]
    rows = [.40, SLOT_Y[0], SLOT_Y[1], 1.0]
    puff = lambda s: .012 * (1 - (s / .13) ** 2)
    m.slab(lambda s, t: (s, t, z_front(t) - puff(s)), lambda s, t: (s, t, z_front(t) + .035 - bow(s)),
           cuts, rows, 'quilt', 'pad',
           lambda s, t: not (SLOT_U[0] < abs(s) < SLOT_U[1] and SLOT_Y[0] < t < SLOT_Y[1]))


def side_shell(m, side):
    """Bolster, hip and head wing in one carbon side, with the waist hole for the lap belt."""
    front = lambda t: lerp_table(SIDE_FRONT, t)
    at = lambda s, t: (side * W, t, front(t) + (REAR(t) - front(t)) * s)
    span = REAR(.47) - front(.47)
    h0, h1 = ((z - front(.47)) / span for z in HOLE_Z)
    rows = [.28, HOLE_Y[0], HOLE_Y[1], .56, .64, .90, 1.10]
    hole = lambda s, t: h0 < s < h1 and HOLE_Y[0] < t < HOLE_Y[1]
    m.sheet(at, [0, .5, h0, h1, 1], rows, 'carbon', lambda s, t: not hole(s, t))


def cushion(m):
    """Quilted seat cushion over a carbon pan, dished into the bolsters, with the crotch-strap slot."""
    cuts = [-W, -.10, -CROTCH_U, CROTCH_U, .10, W]
    rows = [-.24, CROTCH_Z[0], CROTCH_Z[1], .10, .365]
    slot = lambda s, t: abs(s) < CROTCH_U and CROTCH_Z[0] < t < CROTCH_Z[1]
    top = lambda s, t: (s, .37 + .05 * (s / W) ** 2 + .025 * max(0.0, (-.10 - t) / .14), min(t, .333))
    m.slab(top, lambda s, t: (s, .32, min(t, .333)), cuts, rows,
           lambda s, t: 'alcantara' if abs(s) > .10 else 'quilt', 'pad', lambda s, t: not slot(s, t))


def mounts(m):
    """Side plates on floor rails, lightening holes, bolts, crossbars and the red quick-release lever."""
    cuts = [-.24, -.14, -.08, .02, .08, .16, .22, .30]
    rows = [PLATE_T[0], .195, .255, PLATE_T[1]]
    hole = lambda s, t: .195 < t < .255 and any(a < s < b for a, b in ((-.14, -.08), (.02, .08), (.16, .22)))
    for side in (-1, 1):
        m.sheet(lambda s, t: (side * PLATE_X, t, s), cuts, rows, 'plate', lambda s, t: not hole(s, t))
        m.box((min(side * .165, side * .192), .16, -.26), (max(side * .165, side * .192), .172, .32), 'steel',
              skip=('-y',))
        for z in (-.10, .22):
            m.prism((side * PLATE_X, .285, z), (side, 0, 0), .011, .007, 6, 'bolt', smooth=False, back=False)
    m.box((-PLATE_X, .185, -.25), (PLATE_X, .225, -.23), 'steel', skip=('-y', '+x', '-x'))
    m.box((-PLATE_X, .185, .28), (PLATE_X, .225, .30), 'steel', skip=('-y', '+x', '-x'))
    m.box((-.05, .19, -.27), (.05, .22, -.25), 'red', skip=('-y',))
    m.box((-.03, .225, -.22), (.03, .255, -.15), 'plate', skip=('-y',))


def harness(m):
    """Six-point harness laid out ready: shoulder belts from the bulkhead bar through the slots, lap belts
    through the waist holes to the plates, two crotch straps through the cushion, one cam-lock buckle."""
    X, UP, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    for side in (-1, 1):
        u = side * .085
        shoulder = [(u, .74, .588), (u, .762, .565), (u, .80, .515), (u, .846, .48), (u, .846, .41),
                    (side * .08, .70, .385), (side * .06, .50, .33), (side * .035, .40, .15), (side * .02, .49, -.04)]
        m.ribbon(shoulder, [X] * len(shoulder), .045, 'webbing')
        lap = [(side * .03, .47, -.05), (side * W, .47, .24), (side * .183, .40, .28), (side * .183, .31, .29)]
        m.ribbon(lap, [UP, UP, Z, Z], .045, 'webbing')
        crotch = [(side * .009, .44, -.06), (side * .009, .38, -.12), (side * .009, .31, -.12),
                  (side * .009, .255, -.15)]
        m.ribbon(crotch, [X] * 4, .016, 'webbing')
    # Above the thigh line (y .40), so the bolsters stay the first thing beside the cushion.
    m.prism((0, .48, -.05), (0, .5, -.866), .042, .012, 8, 'alloy', cap='buckle')


def build():
    """The seat mesh in seat-node space."""
    m = Mesh()
    back_shell(m)
    back_pad(m)
    for side in (-1, 1):
        side_shell(m, side)
    cushion(m)
    mounts(m)
    harness(m)
    y0, z0 = SEAT_NODE
    m.verts = [(x, y - y0, z - z0) for x, y, z in m.verts]
    return m
