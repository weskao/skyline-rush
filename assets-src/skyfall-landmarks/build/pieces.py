"""The eleven pieces of the Skyfall Archipelago landmark kit, in the game's axes (+Y up, metres, +Z toward the viewer).

Each piece replaces one procedural part of src/courses/skyfall-world-landmarks.ts or skyfall-bridge-dressing.ts and is
drawn with that part's own matrix (src/courses/skyfall-kit.ts), so a node is authored in that part's local space and
stays inside the procedural part's envelope (build.py `check`):
  sky_ring_<r>      TorusGeometry(r, 8) in the XY plane, axis Z; rim torus (r + 0.7, 1.1) at z = 7, inlay (0.85 r, 1.5)
                    at z = -4. Here: chamfered voussoirs with V joints, four keystones, a crystal rim, the inlay ring
                    and four spokes. Real size.
  checkpoint_ring   TorusGeometry(22, 1.8): a voussoir frame with a cyan crystal band inside and on both faces.
  finish_ring       the same frame, gold.
  bridge_rib        TorusGeometry(1, 0.12, .., PI) scaled per instance by (deck width x 0.44, 5.4, 4): modelled as a
                    15 x 5.4 m elliptical arch of nine voussoirs on two imposts, then divided by (15, 5.4, 4).
  relic_pillar      CylinderGeometry(0.7, 1, 1, 6) scaled (3.5, 10, 3.5): a fluted, broken column on an octagonal
                    plinth, modelled at 10 m and divided by (3.5, 10, 3.5), base at y = -0.5.
  bridge_*          BoxGeometry(1, 1, 1) along +Y, scaled per piece (width, length, depth): modelled at a reference
                    size and divided by it into the unit box.
Members are swept rings: a profile listed anticlockwise in (a, z), where a point is centre + a * n + z * Z, and frames
with n x Z = -t (t the direction of travel), which turns every face outward, a step between two profiles at one
station included.
"""
import math

from mathutils import Vector

from mesh import Band, Cell, Mesh

Z = Vector((0, 0, 1))
RING_RADII = (105, 84, 69)
CAPS = {**{f"sky_ring_{r}": 4200 for r in RING_RADII}, "checkpoint_ring": 2400, "finish_ring": 2400, "bridge_rib": 800,
        "relic_pillar": 900, "bridge_beam": 400, "bridge_pylon": 400, "bridge_socket": 240, "bridge_cable": 120}
# reference sizes the unit-box bridge nodes were modelled at (the procedural boxes' width, length, depth)
BEAM, PYLON, SOCKET, CABLE = (1.05, 20.0, 1.48), (2.12, 27.15, 2.06), (1.26, 1.92, 1.42), (0.26, 50.0, 0.26)
RIB = (15.0, 5.4, 4.0)       # the arch the rib is modelled at, divided out after
RELIC = (3.5, 10.0, 3.5)


def octagon(ha, hz, chamfer, ca=0.0, cz=0.0):
    """A chamfered rectangle, half sizes ha x hz, anticlockwise in (a, z)."""
    c = min(chamfer, ha * 0.9, hz * 0.9)
    pts = [(ha, -hz + c), (ha, hz - c), (ha - c, hz), (-ha + c, hz), (-ha, hz - c), (-ha, -hz + c), (-ha + c, -hz), (ha - c, -hz)]
    return [(ca + a, cz + z) for a, z in pts]


def hexagon(ha, hz, ca=0.0, cz=0.0):
    return [(ca + ha * math.cos(k * math.pi / 3), cz + hz * math.sin(k * math.pi / 3)) for k in range(6)]


def perimeter(profile):
    d, out = 0.0, []
    for k, p in enumerate(profile):
        out.append(d)
        d += math.dist(p, profile[(k + 1) % len(profile)])
    return out, d


def surface_uv(surf, along, d, total):
    """Band: u along the member, v round the profile mirrored at its half (no seam); Cell: stretched round it."""
    folded = min(d, total - d)
    if isinstance(surf, Band):
        return surf.uv(along, folded / max(total / 2, surf.height))
    return surf.uv(folded / (total / 2), 0.5)


def sweep(m, stations, surf, tag, caps=""):
    """stations: [(centre, n, profile, smooth)]; `smooth` on a station smooths the segment that ends there along the
    member (each profile side its own group, so the profile's edges stay hard). Caps: "a" first ring, "b" last."""
    rings, along = [], 0.0
    for k, (c, n, profile, _) in enumerate(stations):
        if k:
            along += (c - stations[k - 1][0]).length
        ds, total = perimeter(profile)
        rings.append(([c + n * a + Z * z for a, z in profile], [surface_uv(surf, along, d, total) for d in ds]))
    for k in range(len(stations) - 1):
        (p0, u0), (p1, u1), smooth = rings[k], rings[k + 1], stations[k + 1][3]
        for j in range(len(p0)):
            i = (j + 1) % len(p0)
            m.face([p0[j], p1[j], p1[i], p0[i]], [u0[j], u1[j], u1[i], u0[i]], f"{tag}:{j}" if smooth else None)
    for end, k, step in (("a", 0, 1), ("b", -1, -1)):
        if end in caps:
            pts, c = rings[k][0], stations[k][0]
            t = (stations[k + step][0] - c).normalized() if (stations[k + step][0] - c).length > 1e-6 else Z
            m.face(pts, surf.face([p.dot(stations[k][1]) for p in pts], [p.z for p in pts]), away=c + t)


def arc_stations(point, normal, t0, t1, profiles, joint):
    """One voussoir between parameters t0 and t1: V joints (inset profile) at both ends, `profiles` = (full, inset)."""
    full, inset = profiles
    length = (point(t1) - point(t0)).length
    dt = (t1 - t0) * min(0.2, joint / max(length, 1e-6))
    ts = [t0, t0 + dt, (t0 + t1) / 2, t1 - dt, t1]
    return [(point(t), normal(t), inset if k in (0, 4) else full, k in (2, 3)) for k, t in enumerate(ts)]


def circle(r):
    return (lambda t: Vector((r * math.cos(t), r * math.sin(t), 0))), (lambda t: Vector((math.cos(t), math.sin(t), 0)))


def voussoir_ring(m, r, count, profile, inset, surf, tag, keys=(), key=None, joint=0.35):
    point, normal = circle(r)
    for k in range(count):
        t0, t1 = 2 * math.pi * k / count, 2 * math.pi * (k + 1) / count
        big = k in keys
        stations = arc_stations(point, normal, t0, t1, key if big else (profile, inset), joint)
        sweep(m, stations, surf, f"{tag}{k}", caps="ab" if big else "")


def band_ring(m, r, segments, profile, surf, tag):
    point, normal = circle(r)
    stations = [(point(2 * math.pi * k / segments), normal(2 * math.pi * k / segments), profile, True) for k in range(segments + 1)]
    sweep(m, stations, surf, tag)


def sky_ring(r):
    """The giant ring: voussoirs about 24 m long, a keystone at each quarter, the crystal rim on the +Z face."""
    m, stone = Mesh(f"sky_ring_{r}"), Band("stone")
    count = max(16, round(2 * math.pi * r / 24 / 4) * 4)
    body, joint = octagon(7.6, 7.6, 2.2), octagon(7.1, 7.1, 1.8)
    keystone = (octagon(7.95, 7.95, 1.6, ca=0.0), octagon(7.45, 7.45, 1.3))
    voussoir_ring(m, r, count, body, joint, stone, "v", keys={0, count // 4, count // 2, 3 * count // 4}, key=keystone)
    band_ring(m, r, 64, hexagon(1.1, 0.85, ca=0.7, cz=7.25), Cell("crystal"), "rim")
    band_ring(m, r * 0.85, 48, octagon(1.5, 1.5, 0.45, cz=-4), stone, "inlay")
    for k in range(4):   # spokes from the inlay into the ring's inner face
        t = math.pi / 4 + k * math.pi / 2
        d = Vector((math.cos(t), math.sin(t), 0))
        m.beam(d * (r * 0.85 + 1.2) + Vector((0, 0, -4)), d * (r - 6.8) + Vector((0, 0, -4)), (1.1, 1.1), stone, sides=4)
    return m


def gate_ring(name, lamp):
    """Checkpoint / finish: a stone frame of 16 voussoirs, a lit crystal band inside it and on both faces."""
    m, stone, light = Mesh(name), Band("stone"), Cell(lamp)
    voussoir_ring(m, 22, 16, octagon(1.6, 1.6, 0.5), octagon(1.4, 1.4, 0.4), stone, "v", joint=0.2)
    band_ring(m, 22, 24, octagon(0.28, 0.9, 0.12, ca=-1.5), light, "in")
    for side in (-1, 1):
        band_ring(m, 22, 24, octagon(0.75, 0.16, 0.06, cz=side * 1.62), light, f"face{side}")
    return m


def bridge_rib():
    """The undercroft rib: an elliptical arch of nine voussoirs on two imposts, in unit space after `fit_unit`."""
    m, stone = Mesh("bridge_rib"), Band("stone")
    rx, ry, _ = RIB
    point = lambda t: Vector((rx * math.cos(t), ry * math.sin(t), 0))
    normal = lambda t: Vector((math.cos(t) / rx, math.sin(t) / ry, 0)).normalized()
    full, inset = octagon(0.55, 0.46, 0.14), octagon(0.47, 0.38, 0.1)
    for k in range(9):
        t0, t1 = math.pi * k / 9, math.pi * (k + 1) / 9
        stations = arc_stations(point, normal, t0, t1, (full, inset), 0.08)
        sweep(m, stations, stone, f"v{k}")   # the feet stand on the imposts: no caps
    for side in (-1, 1):
        m.box((min(side * 14.3, side * 16.0), -0.6, -0.46), (max(side * 14.3, side * 16.0), 0.0, 0.46), stone)
    return fit_unit(m, RIB, 0.0)


def relic_pillar():
    """A fluted Doric-like column, broken off at an uneven height, on an octagonal plinth (base y = 0, 10 m tall)."""
    m, relic = Mesh("relic_pillar"), Band("relic")
    m.lathe([(0, 0), (3.0, 0), (3.0, 0.7), (2.8, 0.95), (0, 0.95)], 8, relic)
    m.lathe([(2.62, 0.95), (2.74, 1.1), (2.74, 1.32), (2.5, 1.6), (2.3, 1.6)], 24, relic, smooth="torus")
    sides, rows = 48, [(1.6, 2.3), (4.6, 2.22), (7.4, 2.13)]
    top = [8.7 + 0.55 * math.sin(3.1 * j / sides * 2 * math.pi + 0.4) + 0.3 * math.sin(7.3 * j / sides * 2 * math.pi) for j in range(sides)]
    radius = lambda r, j: r * (1.0 if j % 3 == 0 else 0.93)   # sixteen flutes between arrises
    ring = lambda y, r: [Vector((radius(r, j) * math.cos(2 * math.pi * j / sides), y if y is not None else top[j],
                                 radius(r, j) * math.sin(2 * math.pi * j / sides))) for j in range(sides)]
    levels = [ring(y, r) for y, r in rows] + [ring(None, 2.05)]
    around = 2 * math.pi * 2.2
    for k in range(len(levels) - 1):
        for j in range(sides):
            i = (j + 1) % sides
            pts = [levels[k][j], levels[k][i], levels[k + 1][i], levels[k + 1][j]]
            uvs = [relic.uv(around * jj / sides, (p.y - 1.6) / max(8.0, relic.height)) for jj, p in zip((j, j + 1, j + 1, j), pts)]
            m.face(pts, uvs, f"shaft{j}", away=Vector((0, pts[0].y, 0)))
    centre = Vector((0, min(top) - 0.25, 0))   # the break: a shallow cone of rubble down to its lowest edge
    for j in range(sides):
        pts = [levels[-1][j], levels[-1][(j + 1) % sides], centre]
        m.face(pts, relic.face([p.x for p in pts], [p.z for p in pts]), away=Vector((0, -10, 0)))
    return fit_unit(m, RELIC, -0.5)


def member(name, ref, sections, surf, sides_tag="m"):
    """A straight member along +Y, centred, `sections` = [(y, profile, smooth)], capped, divided by `ref` after."""
    m = Mesh(name)
    stations = [(Vector((0, y, 0)), Vector((1, 0, 0)), profile, smooth) for y, profile, smooth in sections]
    sweep(m, stations, surf, sides_tag, caps="ab")
    return fit_unit(m, ref, 0.0)


def bridge_beam():
    """Box girder: a recessed web between stiffener bands every 5 m (four-way the same, as its roll is the road's)."""
    full, web = octagon(0.525, 0.74, 0.12), octagon(0.47, 0.68, 0.1)
    sections = [(-10, full, False), (-9.85, full, False), (-9.85, web, False)]
    for y in (-5, 0, 5):
        sections += [(y - 0.15, web, False), (y - 0.15, full, False), (y + 0.15, full, False), (y + 0.15, web, False)]
    sections += [(9.85, web, False), (9.85, full, False), (10, full, False)]
    return member("bridge_beam", BEAM, sections, Band("steel"))


def bridge_pylon():
    """Concrete pylon: plinth, tapered shaft, capital band and the cable saddle block."""
    h = PYLON[1] / 2
    plinth, shaft0, shaft1 = octagon(1.06, 1.03, 0.15), octagon(0.92, 0.9, 0.22), octagon(0.78, 0.76, 0.2)
    capital, saddle = octagon(1.0, 0.98, 0.18), octagon(0.85, 0.83, 0.12)
    sections = [(-h, plinth, False), (-h + 1.3, plinth, False), (-h + 1.3, shaft0, False), (h - 2.4, shaft1, False),
                (h - 2.4, capital, False), (h - 1.4, capital, False), (h - 1.4, saddle, False), (h, saddle, False)]
    return member("bridge_pylon", PYLON, sections, Band("concrete"))


def bridge_socket():
    """Brass cable anchor: a base plate, a tapering socket and a collar."""
    h = SOCKET[1] / 2
    plate, neck0, neck1 = octagon(0.63, 0.71, 0.08), octagon(0.42, 0.48, 0.14), octagon(0.3, 0.33, 0.1)
    collar, tip = octagon(0.36, 0.4, 0.1), octagon(0.2, 0.22, 0.06)
    sections = [(-h, plate, False), (-h + 0.26, plate, False), (-h + 0.26, neck0, False), (0.3, neck1, False),
                (0.3, collar, False), (0.48, collar, False), (0.48, neck1, False), (h, tip, False)]
    return member("bridge_socket", SOCKET, sections, Cell("brass"))


def bridge_cable():
    """Stay cable: a strand with a thicker sleeve at each end."""
    h = CABLE[1] / 2
    sleeve, strand = octagon(0.13, 0.13, 0.04), octagon(0.085, 0.085, 0.025)
    sections = [(-h, sleeve, False), (-h + 1.5, sleeve, False), (-h + 1.5, strand, False), (h - 1.5, strand, True),
                (h - 1.5, sleeve, False), (h, sleeve, False)]
    return member("bridge_cable", CABLE, sections, Cell("cable"))


def fit_unit(m, ref, offset_y):
    """Divides the authored piece by its reference size (and shifts y): the procedural matrix scales it back."""
    for p in m.verts:
        p.x, p.y, p.z = p.x / ref[0], p.y / ref[1] + offset_y, p.z / ref[2]
    return m


def build_all():
    return ([sky_ring(r) for r in RING_RADII] + [gate_ring("checkpoint_ring", "beacon"), gate_ring("finish_ring", "gold"),
            bridge_rib(), relic_pillar(), bridge_beam(), bridge_pylon(), bridge_socket(), bridge_cable()])
