"""Tokyo taxi body in three.js car space (Y up, nose toward -Z, metres), measured from ref/left.png (171 px/m once
the hubs are registered on the Roadster wheelbase, 2.77 m), ref/front.png, ref/rear.png and ref/top.png. Every
constant names its view or says `inferred`.

Body: one smooth loft over an even z grid (box-sedan section, crisp shoulder), arches cut afterwards by boolean
(3d-asset-pipeline rule 25). Greenhouse: a second loft whose top strip is the windshield, roof and back glass and
whose side strips are the side windows; its painted surface carries the pillars, and the dark glass sits 4 mm proud
of it, so no interior is ever needed."""
import math

Z_NOSE, Z_TAIL = -2.19, 2.545        # left.png bumper faces: length 4.735 m
Z_BODY0, Z_BODY1 = -2.10, 2.48       # sheet-metal ends (left_matte.png faces); the bumpers carry the rest
HALF_W = .915                        # front.png / rear.png body 1.83 m (gate g01: 1.77 read 3 cm narrow per side)
HUB_X, HUB_Y = .80, .33              # front.png tyre centres +-0.78; left.png hub 0.33 m up
TYRE_R, TYRE_HW = .31, .095          # left.png tyre radius; front.png tyre width 0.19
ARCH_R, ARCH_Z = .37, (-1.35, 1.42)  # left.png arch lip radius; hubs on the contract wheelbase
WELL_X = .60                         # inferred: wheel-well inner wall
Z_WS0, Z_ROOF0, Z_ROOF1, Z_BG1 = -.88, -.29, 1.15, 1.76   # left.png: windshield base, roof front/back, back-glass base
ROOF_Y = 1.465                       # left.png roof (sign excluded)
BELT_HW = .845                       # front.png: shoulder steps 4 cm in to the window line
ROOF_HW = .53                        # front.png / top.png: greenhouse 1.06 m at the roof rails


def _lerp(a, b, t):
    return a + (b - a) * t


def _ramp(z, pts):
    """Piecewise-linear y(z) through (z, y) points (clamped)."""
    if z <= pts[0][0]:
        return pts[0][1]
    for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
        if z <= z1:
            return _lerp(y0, y1, (z - z0) / (z1 - z0))
    return pts[-1][1]


def top_y(z):
    """Sheet-metal top (left_matte.png profile): hood 0.85 at the nose to 0.98 at the cowl, belt, deck 1.00 -> 0.97."""
    return _ramp(z, [(Z_BODY0, .79), (-2.05, .845), (-1.75, .895), (-1.31, .94), (Z_WS0, .985), (Z_BG1, 1.0),
                     (2.20, .985), (2.36, .965), (Z_BODY1, .88)])


def bottom_y(z):
    """Underside: 0.17 sill between the wheels (left.png), overhangs tucked up behind the bumpers (inferred)."""
    return _ramp(z, [(Z_BODY0, .28), (-1.80, .19), (-1.05, .14), (1.10, .14), (1.80, .20), (Z_BODY1, .30)])


def half_w(z):
    """Plan view: corners rounded over the last 15-20 cm (top.png)."""
    if z < -1.98:
        t = (z - Z_BODY0) / (-1.98 - Z_BODY0)
        return _lerp(.83, HALF_W, math.sin(t * math.pi / 2))
    if z > 2.33:
        t = (Z_BODY1 - z) / (Z_BODY1 - 2.33)
        return _lerp(.86, HALF_W, math.sin(t * math.pi / 2))
    return HALF_W


def body_section(z):
    """Closed cross-section ring: near-vertical flanks, a crisp shoulder line, a flat hood/deck (front.png, rear.png)."""
    w, top, bot = half_w(z), top_y(z), bottom_y(z)
    right = [(.0, bot), (w - .07, bot), (w - .015, bot + .05), (w, bot + .15), (w, top - .13), (w - .006, top - .05),
             (w - .03, top - .012), (w - .09, top), (w * .5, top + .006), (.0, top + .008)]
    left = [(-x, y) for x, y in reversed(right[1:-1])]
    return [(x, y, z) for x, y in right + left]


def body_verts():
    from roadster_geom import loft
    n = 48
    zs = [_lerp(Z_BODY0, Z_BODY1, i / n) for i in range(n + 1)]
    return loft([body_section(z) for z in zs], close=True)


def _bow(t):
    """Glass bow, half linear and half sine (left_matte.png: 0.31/0.61/0.77 of the rise at t .25/.5/.75)."""
    t = max(t, 0.)   # float drift past the base
    return .5 * t + .5 * math.sin(t * math.pi / 2)


def roof_y(z):
    """Roofline: windshield and back glass slightly bowed (left.png)."""
    if z <= Z_ROOF0:
        t = (z - Z_WS0) / (Z_ROOF0 - Z_WS0)
        return _lerp(top_y(z) + .015, ROOF_Y, _bow(t))   # max: float drift past the base
    if z >= Z_ROOF1:
        t = (Z_BG1 - z) / (Z_BG1 - Z_ROOF1)
        return _lerp(top_y(z) + .015, ROOF_Y, _bow(t))
    return ROOF_Y + .012 * math.sin(math.pi * (z - Z_ROOF0) / (Z_ROOF1 - Z_ROOF0))


def roof_hw(z):
    """Half width at the top of the greenhouse: wide at the glass bases, the roof rails over the roof (front.png)."""
    if z <= Z_ROOF0:
        return _lerp(.74, ROOF_HW, (z - Z_WS0) / (Z_ROOF0 - Z_WS0))
    if z >= Z_ROOF1:
        return _lerp(.72, ROOF_HW, (Z_BG1 - z) / (Z_BG1 - Z_ROOF1))
    return ROOF_HW


GH_ZS = [_lerp(Z_WS0, Z_BG1, i / 40) for i in range(41)]


def gh_frame(z):
    """(belt y, belt half width, rail point (x, y), roof edge (x, y), crown y) of the greenhouse at station z."""
    yb, top, r = top_y(z) - .01, roof_y(z), roof_hw(z)
    return yb, BELT_HW, (r + .02, top - .035), (r - .035, top), top + .014


def gh_section(z):
    yb, wb, rail, edge, crown = gh_frame(z)
    right = [(.0, yb), (wb, yb), rail, edge, (edge[0] * .5, crown - .003), (.0, crown)]
    left = [(-x, y) for x, y in reversed(right[1:-1])]
    return [(x, y, z) for x, y in right + left]


def greenhouse_verts():
    from roadster_geom import loft
    return loft([gh_section(z) for z in GH_ZS], close=True)


def side_point(z, u, side, proud=.0):
    """Point at fraction u up the greenhouse side strip (belt -> roof rail), `proud` metres out along its normal."""
    yb, wb, rail, _, _ = gh_frame(z)
    dx, dy = rail[0] - wb, rail[1] - yb
    n = math.hypot(dx, dy)
    return (side * (wb + dx * u + dy / n * proud), yb + dy * u - dx / n * proud, z)


def top_point(z, v, proud=.0):
    """Point across the top strip (v = -1 left roof edge .. 1 right), lifted `proud` metres (windshield, back glass)."""
    _, _, _, edge, crown = gh_frame(z)
    x = v * edge[0]
    return (x, _lerp(crown - .003, edge[1], abs(v)) + proud, z)


def sheet(rows):
    """Quad sheet from equal-length rows of points (glass, which renders double-sided)."""
    from roadster_geom import loft
    return loft(rows, close=False)


def glass_verts():
    """Dark glass: windshield, back glass and two side windows per side (left.png door split at the B-pillar)."""
    from roadster_geom import merge
    ws = [z for z in GH_ZS if -.85 <= z <= -.32]
    bg = [z for z in GH_ZS if 1.20 <= z <= 1.72]
    parts = [sheet([[top_point(z, v, .005) for v in (-.86, -.43, 0, .43, .86)] for z in ws]),
             sheet([[top_point(z, v, .005) for v in (-.84, -.42, 0, .42, .84)] for z in bg])]
    for side in (-1, 1):
        for z0, z1 in ((-.80, .15), (.28, 1.30)):    # front door, rear door (left.png B-pillar at z .15-.28)
            zs = [z0] + [z for z in GH_ZS if z0 < z < z1] + [z1]
            parts.append(sheet([[side_point(z, u, side, .004) for u in (.10, .50, .88)] for z in zs]))
    return merge(*parts)


def window_outline(side):
    """Polyline round each side window, just outside the glass (chrome surrounds, left.png)."""
    out = []
    for z0, z1 in ((-.80, .15), (.28, 1.30)):
        zs = [z0] + [z for z in GH_ZS if z0 < z < z1] + [z1]
        top = [side_point(z, .91, side, .006) for z in zs]
        bot = [side_point(z, .07, side, .006) for z in zs]
        out.append(top + list(reversed(bot)) + [top[0]])
    return out
