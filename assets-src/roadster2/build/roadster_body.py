"""Roadster 2 body, canopy and black lower skins in three.js car space (Y up, nose toward -Z, metres).

it7 (2026-12-10): a faceted wedge rebuilt from docs/designs/roadster2-reference/ (05 front, 11 plan, 14 side,
15 front three-quarter, 01/03/06 rear). The it6 loft was a rounded tub whose hood sat .28 m under the fender
tops, which read as a dished nose. Now every cross-section is a chain of flat facets meeting at creases:

  centre -> hood edge (flat hood panel, photo 11) -> crest (fender top / beltline / rear sail ridge)
  -> shoulder (widest crease, photo 15) -> mid side (slight bulge) -> lower side -> bottom.

Rings are smoothed along the length only (never across a ring), so each crease runs as one clean line.
The canopy's base sits on the hood-edge line, so glass and body share one seam. Contract (asset-brief.md):
wheel centres, tyre radius, wing pivot and ports are unchanged, bounds stay within the it6 box.
"""
from roadster_geom import _resample, loft, merge

# z, hood centre y, hood edge (x, y), crest (x, y), shoulder (x, y), lower side (x, y), bottom (x, y)
STATIONS = [
    (-2.48, .600, .50, .605, .74, .665, .92, .52, .90, .34, .80, .28),
    (-2.30, .650, .51, .655, .80, .730, 1.05, .58, 1.03, .33, .93, .25),
    (-1.95, .730, .53, .735, .86, .850, 1.15, .68, 1.13, .32, 1.03, .23),
    (-1.35, .845, .56, .850, .92, .978, 1.19, .75, 1.17, .32, 1.07, .22),
    (-.95, .880, .585, .885, .945, .982, 1.185, .77, 1.165, .32, 1.07, .22),
    (-.55, .880, .900, .950, .965, .965, 1.17, .78, 1.15, .32, 1.06, .22),
    (.15, .880, .945, .955, .990, .970, 1.16, .79, 1.14, .32, 1.05, .22),
    (.80, .900, .910, .960, .960, 1.040, 1.17, .81, 1.15, .33, 1.06, .22),
    (1.30, .930, .760, 1.00, .915, 1.115, 1.19, .85, 1.17, .34, 1.07, .22),
    (1.80, .985, .660, 1.000, .919, 1.091, 1.16, .87, 1.14, .36, 1.04, .26),
    (2.20, 1.020, .620, 1.025, .930, 1.045, 1.09, .89, 1.07, .38, .98, .28),
    (2.37, 1.020, .610, 1.025, .940, 1.035, 1.04, .90, 1.03, .40, .95, .30),
]
# Glass roof line (z, roof half-width, roof y) from the windshield foot to the end of the rear glass between the
# sails. The windshield foot is the narrow straight edge of photo 11; the peak 1.305 (the it6 contract height) sits
# over the doors' rear, as in photo 14, and the roof then falls straight to the tail along the sail ridges.
# Photo 01: behind the glass the deck is flat and level with the sail ends (y 1.02), so the stowed wing blade
# lies on it as the full-width ducktail; the glass runs out to the deck at z 2.20.
ROOF = [(-.95, .55, .895), (-.55, .60, 1.10), (.15, .62, 1.27), (.80, .62, 1.305), (1.30, .58, 1.15),
        (1.80, .52, 1.04), (2.20, .50, 1.022)]
STATION_SUB = 4
BULGE = .012          # mid-side bulge: the flanks are not flat sheet (photos 14, 15)
SEAT = .006           # canopy base sunk below the hood-edge line, so no gap shows at the seam
SKIN = .006           # black lower skins stand this far proud of the paint


def rows():
    """Stations resampled along z (Catmull-Rom clamped per span: no overshoot, stations kept)."""
    return _resample(STATIONS, STATION_SUB, False)


def _half(r):
    """Right half of one cross-section, from the centreline down to the bottom edge: [(x, y), ...]."""
    _z, hc, hx, hy, cx, cy, sx, sy, lx, ly, bx, by = r
    mid = (max(sx, lx) + BULGE, (sy + ly) / 2)
    return [(0.0, hc), (hx, hy), (cx, cy), (sx, sy), mid, (lx, ly), (bx, by)]


def ring(r):
    half = _half(r)
    right = [(x, y, r[0]) for x, y in half[1:]]
    left = [(-x, y, z) for x, y, z in reversed(right)]
    return left + [(0.0, half[0][1], r[0])] + right


def body_verts():
    return loft([ring(r) for r in rows()], close=True)


def side_x(r, y):
    """Half-width of the painted flank at height y (from the bottom edge up over the shoulder to the crest)."""
    pts = list(reversed(_half(r)[2:]))   # bottom, lower, mid, shoulder, crest: rising y
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if y <= y1:
            t = 0.0 if y1 == y0 else max(0.0, (y - y0) / (y1 - y0))
            return x0 + (x1 - x0) * t
    return pts[-1][0]


def row_at(z):
    """A cross-section row at any z, linear between the resampled rows."""
    rs = rows()
    for a, b in zip(rs, rs[1:]):
        if z <= b[0]:
            t = max(0.0, (z - a[0]) / (b[0] - a[0]))
            return tuple(p + (q - p) * t for p, q in zip(a, b))
    return rs[-1]


def skin(z0, z1, top, side):
    """Black lower skin on one flank, from the bottom edge up to top(z), following the painted facets."""
    rings = []
    for r in rows():
        if not z0 <= r[0] <= z1:
            continue
        by, ly, y1 = r[11], r[9], top(r[0])
        mid = (r[7] + ly) / 2   # the flank bulge (_half): a skin reaching past it must bend there, or paint pokes through
        ys = [by + .004] + [y for y in (ly, mid) if by + .004 < y < y1] + [y1]
        while len(ys) < 4:      # same point count on every ring: split the widest gap
            k = max(range(len(ys) - 1), key=lambda i: ys[i + 1] - ys[i])
            ys.insert(k + 1, (ys[k] + ys[k + 1]) / 2)
        outer = [(side * (side_x(r, y) + SKIN), y, r[0]) for y in ys]
        inner = [(side * (side_x(r, y) - .02), y, r[0]) for y in reversed(ys)]
        rings.append(outer + inner)
    return loft(rings, close=True)


def lower_skins(side):
    """Photo 14/03/05: black sill rising toward the rear arch, black rear corner pod, black front corner."""
    sill = skin(-.86, .93, lambda z: .34 + (z + .86) / 1.79 * .12, side)
    rear = skin(1.91, 2.37, lambda z: .70 + (z - 1.91) / .46 * .16, side)   # photo 02: pod edge rises to the tail
    front = skin(-2.48, -1.84, lambda z: .36, side)
    return merge(sill, rear, front)


def canopy_verts():
    """Glass from the hood-edge line up to the roof: base-left, roof-left, roof-right, base-right per ring."""
    roof = _resample(ROOF, STATION_SUB, False)

    def roof_at(z):   # the roof curve sampled at a body ring's z (linear between its dense samples)
        for (z0, w0, y0), (z1, w1, y1) in zip(roof, roof[1:]):
            if z <= z1:
                t = (z - z0) / (z1 - z0)
                return w0 + (w1 - w0) * t, y0 + (y1 - y0) * t
        return roof[-1][1:]
    rings, line = [], []
    for r in rows():
        z = r[0]
        if not ROOF[0][0] - 1e-9 <= z <= ROOF[-1][0] + 1e-9:
            continue
        rw, ry = roof_at(z)
        bx, by = r[2], r[3] - SEAT
        rings.append([(-bx, by, z), (-rw, ry, z), (rw, ry, z), (bx, by, z)])
        line.append((rw, ry, z))
    return loft(rings, close=False), line


def _check():
    """Build-time self-check: the canopy stations are body stations and every crease sits above the one below."""
    zs = {s[0] for s in STATIONS}
    assert all(z in zs for z, _w, _y in ROOF), "a roof key is not a body station"
    for r in rows():
        _z, hc, hx, hy, cx, cy, sx, sy, lx, ly, bx, by = r
        assert hx < cx <= sx + 1e-9 and by < ly < sy < cy, ("creases out of order", r)
        assert hy - hc < .1 or _z > -.96, ("hood dished ahead of the windshield", r)


_check()
