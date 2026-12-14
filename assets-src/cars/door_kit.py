"""Shared door hardware for every player car: one parametric builder, fed by the car's door-fit.json.

The runtime rig (src/door-hardware.ts, src/roadster-doors.ts) reads the same door-fit.json, so the hinge axis the
geometry is built around is the axis the door turns about. Pure geometry: returns (verts, faces) in three.js car
space (+y up, -z forward, metres) for the right-hand door; `mirror` makes the left one. Each car's build.py turns
the pieces into objects with its own `part`/`node` helpers and materials (assets-src/cars/roadster2/build).

Knobs, door-fit.json "hardware" (conventional front-hinged door):
  hingeY [lo, hi]  heights of the two hinges on the pivot axis (fit.pivot x/z; the axis is vertical)
  knuckleR, knuckleH  knuckle radius and half height: the fixed half sits below hingeY, the door half above,
                   co-radial on the axis, so they meet end to end at any angle
  thickness        door depth: inner skin = outer skin - thickness; edge returns close the gap
  beltY, latchY    top of the door box (the glass rides above it) and the latch height on the rear face
  pillarGap        clearance from the fixed knuckle to the hinge pillar face ahead of it
fit.links[] (check strap): {node, body:[x,y,z], door:[x,y,z]} right-side anchors; the strap is a link node at the
body anchor whose bar points at the door anchor (the rig re-aims it every frame).

Nodes per side <s> (l|r), all at the model root: door_hinge_fixed_<s> (hinge pillar, fender liner, jamb returns,
seal, striker, fixed knuckles and pin), door_hinge_leaf_<s> (door inner skin, edge returns, latch, door knuckles,
gooseneck arms), and each link node with its bar as a child mesh. Dihedral sets (fixed bracket, moving leaf, links,
gas strut) extend this module, never a car's own copy.

Variant nodes: none (one door set per side). Used by: crimson-gt.
"""
import math

SIDES_OF_KNUCKLE = 12


def _box(p0, p1, half):
    """Closed bar from p0 to p1 with a square section of half size `half` (any direction)."""
    ax = [b - a for a, b in zip(p0, p1)]
    length = math.sqrt(sum(c * c for c in ax)) or 1.0
    ax = [c / length for c in ax]
    ref = (0.0, 1.0, 0.0) if abs(ax[1]) < .9 else (1.0, 0.0, 0.0)
    u = _norm(_cross(ax, ref))
    v = _cross(ax, u)
    ring = lambda p: [tuple(p[i] + half * (su * u[i] + sv * v[i]) for i in range(3))
                      for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    verts = ring(p0) + ring(p1)
    faces = [(0, 3, 2, 1), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
    return verts, faces


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _norm(a):
    n = math.sqrt(sum(c * c for c in a)) or 1.0
    return tuple(c / n for c in a)


def _cyl(x, z, y0, y1, r, n=SIDES_OF_KNUCKLE):
    """Capped vertical cylinder on the axis (x, z)."""
    verts = [(x + r * math.cos(2 * math.pi * i / n), y, z + r * math.sin(2 * math.pi * i / n))
             for y in (y0, y1) for i in range(n)]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    return verts, faces


def _slab(grid, d):
    """Closed sheet: a rows x cols grid of points and its copy moved by d, walled round the edge."""
    rows, cols = len(grid), len(grid[0])
    top = [p for row in grid for p in row]
    verts = top + [tuple(p[i] + d[i] for i in range(3)) for p in top]
    m = rows * cols
    at = lambda r, c: r * cols + c
    faces = []
    for r in range(rows - 1):
        for c in range(cols - 1):
            q = (at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c))
            faces += [q, tuple(m + i for i in q[::-1])]
    edge = [at(0, c) for c in range(cols)] + [at(r, cols - 1) for r in range(1, rows)]
    edge += [at(rows - 1, c) for c in range(cols - 2, -1, -1)] + [at(r, 0) for r in range(rows - 2, 0, -1)]
    faces += [(a, b, m + b, m + a) for a, b in zip(edge, edge[1:] + edge[:1])]
    return verts, faces


def _merge(*parts):
    verts, faces = [], []
    for v, f in parts:
        faces += [tuple(i + len(verts) for i in face) for face in f]
        verts += list(v)
    return verts, faces


def mirror(mesh):
    """Right-hand piece to left-hand: x negated, winding reversed so faces still point out."""
    verts, faces = mesh
    return [(-x, y, z) for x, y, z in verts], [tuple(face[::-1]) for face in faces]


def _lerp(a, b, t):
    return a + (b - a) * t


def front_z(fit, y):
    """Front shut line z at height y: the lower line, or past frontBreakY the raked upper line where that lies further
    back (the same max as doorFrontZ in src/roadster-door-aperture.ts)."""
    lower = lambda h: fit["frontZ"] + fit["frontSlope"] * (h - fit["sillY"])
    if "frontBreakY" not in fit:
        return lower(y)
    return max(lower(y), lower(fit["frontBreakY"]) + fit["frontUpperSlope"] * (y - fit["frontBreakY"]))


def conventional_door(fit, skin_x):
    """Right-hand hardware for a front-hinged door. skin_x(y, z) is the body's outer half-width there.

    Returns {"fixed": mesh, "leaf": mesh, "links": {name: (origin, mesh in the link's frame)}}.
    """
    hw = fit["hardware"]
    sill, belt = fit["sillY"], hw["beltY"]
    px, pz = fit["pivot"][0], fit["pivot"][2]
    kr, kh, t = hw["knuckleR"], hw["knuckleH"], hw["thickness"]
    gap = .003                                         # jamb and door faces stand off the shared cut plane
    front = lambda y: front_z(fit, y)
    rear = lambda y: fit["rearZ"] - fit["rearSlope"] * (y - sill)
    pillar = pz - kr - hw["pillarGap"]                 # hinge pillar face, ahead of the fixed knuckles
    inboard = px - hw["pillarDepth"]
    ys = [_lerp(sill, belt, j / 8) for j in range(9)]

    fixed, leaf = [], []
    # Hinge pillar: a vertical face across the cavity ahead of the door, from the cabin side out to the skin.
    fixed.append(_slab([[(_lerp(inboard, skin_x(y, pillar) - .002, i / 4), y, pillar) for i in range(5)] for y in ys],
                       (0, 0, -.004)))
    # Fender liner: the inside of the fender skin over that cavity, so the open gap never shows through the paint.
    liner = lambda y, s: _lerp(pillar, front(y) - gap, s)
    fixed.append(_slab([[(skin_x(y, liner(y, s)) - .002, y, liner(y, s)) for s in (0, .25, .5, .75, 1)] for y in ys],
                       (-.004, 0, 0)))
    # Cavity floor and roof, pillar to shut plane.
    for y, d in ((sill, (0, -.004, 0)), (belt, (0, .004, 0))):
        fixed.append(_slab([[(_lerp(inboard, skin_x(y, z) - .002, i / 3), y, z) for i in range(4)]
                            for z in (pillar, _lerp(pillar, front(y) - gap, .5), front(y) - gap)], d))
    # Rear jamb and sill jamb returns: from the skin in by the door's depth, just behind the cut planes.
    depth = t + .012
    fixed.append(_slab([[(skin_x(y, rear(y)) - .002 - depth * i / 2, y, rear(y) + gap) for i in range(3)] for y in ys],
                       (0, 0, .004)))
    zs = [_lerp(front(sill), rear(sill), k / 12) for k in range(13)]
    fixed.append(_slab([[(skin_x(sill, z) - .002 - depth * i / 2, sill - gap, z) for i in range(3)] for z in zs],
                       (0, -.004, 0)))
    # Seal bead on both jambs, and the striker on the rear jamb.
    seal = hw["seal"]
    fixed.append(_slab([[(skin_x(y, rear(y)) - depth * .55 + o, y, rear(y) + gap - .004) for o in (-seal, seal)]
                        for y in ys], (0, 0, -.004)))
    fixed.append(_slab([[(skin_x(sill, z) - depth * .55 + o, sill - gap + .004, z) for o in (-seal, seal)] for z in zs],
                       (0, -.004, 0)))
    latch = hw["latchY"]
    sx = skin_x(latch, rear(latch)) - t * .5
    fixed.append(_box((sx, latch, rear(latch) + gap), (sx, latch, rear(latch) - .012), .007))

    # Hinges: fixed knuckle below, door knuckle above, one pin through both; arms to the pillar and to the door face.
    for hy in hw["hingeY"]:
        fixed.append(_cyl(px, pz, hy - kh, hy, kr))
        fixed.append(_cyl(px, pz, hy - kh - .006, hy + kh + .006, kr * .35, 8))
        fixed.append(_box((px, hy - kh * .5, pz - kr * .5), (px, hy - kh * .5, pillar - .002), .009))
        leaf.append(_cyl(px, pz, hy, hy + kh, kr))
        door_face = (skin_x(hy, front(hy)) - t * .5, hy + kh * .5, front(hy) + gap)
        bend = (door_face[0] - t * .4, hy + kh * .5, _lerp(pz, door_face[2], .45))
        leaf.append(_box((px, hy + kh * .5, pz + kr * .5), bend, .008))
        leaf.append(_box(bend, (door_face[0], door_face[1], door_face[2] + .006), .008))

    # Door box: inner skin `thickness` inside the outer skin, closed by front, rear and bottom returns and a belt cap.
    lo, hi = sill + gap, belt
    zrow = lambda y: [_lerp(front(y) + gap, rear(y) - gap, k / 12) for k in range(13)]
    rows = [_lerp(lo, hi, j / 8) for j in range(9)]
    leaf.append(_slab([[(skin_x(y, z) - t, y, z) for z in zrow(y)] for y in rows], (.004, 0, 0)))
    for edge, d in ((lambda y: front(y) + gap, (0, 0, .004)), (lambda y: rear(y) - gap, (0, 0, -.004))):
        leaf.append(_slab([[(skin_x(y, edge(y)) - .002 - (t - .002) * i / 2, y, edge(y)) for i in range(3)] for y in rows], d))
    for y, d in ((lo, (0, .004, 0)), (hi, (0, -.004, 0))):
        leaf.append(_slab([[(skin_x(y, z) - .002 - (t - .002) * i / 2, y, z) for i in range(3)] for z in zrow(y)], d))
    leaf.append(_box((sx, latch, rear(latch) - gap), (sx, latch, rear(latch) - gap - .02), .009))

    links = {}
    for link in fit.get("links", []):
        body, door = link["body"], link["door"]
        reach = [d - b for b, d in zip(body, door)]
        length = math.sqrt(sum(c * c for c in reach))
        far = [c * (length + hw.get("strapTail", .08)) / length for c in reach]
        links[link["node"]] = (tuple(body), _merge(_box((0, 0, 0), tuple(far), .005),
                                                   _box((0, 0, 0), tuple(c * .02 / length for c in reach), .011)))
    return {"fixed": _merge(*fixed), "leaf": _merge(*leaf), "links": links}


def build_conventional_door(collection, fit, skin_x, material, part, node):
    """Both sides' nodes from conventional_door(), named per the contract above."""
    pieces = conventional_door(fit, skin_x)
    for side, tag in ((-1, "l"), (1, "r")):
        flip = mirror if side < 0 else (lambda mesh: mesh)
        part("door_hinge_fixed_" + tag, collection, *flip(pieces["fixed"]), material)
        part("door_hinge_leaf_" + tag, collection, *flip(pieces["leaf"]), material)
        for name, (origin, bar) in pieces["links"].items():
            pivot = node(f"{name}_{tag}", collection, pos=(side * origin[0], origin[1], origin[2]))
            part(f"{name}_bar_{tag}", collection, *flip(bar), material, pivot)
