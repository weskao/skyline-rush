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
  hingeArms        optional [bend, end] right-side points per hinge for the door knuckle's gooseneck, where the
                   straight default would swing out through the fender; `end` lands inside the door box
fit.links[] (check strap): {node, body:[x,y,z], door:[x,y,z]} right-side anchors; the strap is a link node at the
body anchor whose bar points at the door anchor (the rig re-aims it every frame).

Knobs, door-fit.json "hardware" (dihedral door, fit.fixedAxis: it turns about one tilted pin axis through fit.pivot,
the axis of fit.euler as one rotation, see hinge_axis):
  hingeS           stations of the hinges along that axis from the pivot (metres, the axis pointing up)
  knuckleR, knuckleH  as above, along the tilted axis: fixed half before each station, door half after it
  thickness, beltY, latchY, seal  as above (door box, jamb returns, striker and latch shared with the conventional set)
  bracketFeet      one point per station on the body skin: the bracket leg from the fixed knuckle lands there, and a
                   base plate joins the feet
  leafEdge [a, b]  the door-side plate along the door's front edge; each door knuckle's gooseneck meets it
  mounts           {link node: foot}: a lug from that foot on the body up to the link's body end
  strutR           gas strut tube radius (rod at half)
fit.links[] as above; a link with `rod` is a gas strut: its tube and its rod (child mesh `<rod>_<s>`, slid by the rig)
are sized from the stroke over the full turn, so the rod never leaves the tube. A link without `rod` is a rigid arm:
put its body end on the pin axis so its length holds at every angle.

Nodes per side <s> (l|r), all at the model root: door_hinge_fixed_<s> (hinge pillar or bracket, fender liner, jamb
returns, seal, striker, fixed knuckles and pin), door_hinge_leaf_<s> (door inner skin, edge returns, latch, door
knuckles, gooseneck arms, door plate), and each link node with its bar (and rod) as child meshes.

Variant nodes: none (one door set per side; conventional_door or dihedral_door).
Used by: crimson-gt (conventional), roadster2 (dihedral).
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


def outline_z(rows, y, column):
    for a, b in zip(rows, rows[1:]):
        if y <= b[0]:
            return _lerp(a[column], b[column], max(0, (y - a[0]) / (b[0] - a[0])))
    return rows[-1][column]


def rear_z(fit, y):
    if "outline" in fit:
        return outline_z(fit["outline"], y, 2)
    return fit["rearZ"] - fit["rearSlope"] * (y - fit["sillY"])


def front_z(fit, y):
    """Front shut line z at height y: the lower line, or past frontBreakY the raked upper line where that lies further
    back (the same max as doorFrontZ in src/roadster-door-aperture.ts)."""
    if "outline" in fit:
        return outline_z(fit["outline"], y, 1)
    lower = lambda h: fit["frontZ"] + fit["frontSlope"] * (h - fit["sillY"])
    if "frontBreakY" not in fit:
        return lower(y)
    return max(lower(y), lower(fit["frontBreakY"]) + fit["frontUpperSlope"] * (y - fit["frontBreakY"]))


GAP = .003                                             # jamb and door faces stand off the shared cut plane


def _rows(fit, lo, hi):
    rows = {_lerp(lo, hi, j / 8) for j in range(9)}
    rows.update(y for y, _, _ in fit.get("outline", []) if lo < y < hi)
    return sorted(rows)


def _cut_lines(fit):
    """Front and rear shut lines z(y), and the rows the jambs are sampled on (sill to belt)."""
    sill = fit["sillY"]
    rear = lambda y: rear_z(fit, y)
    return (lambda y: front_z(fit, y)), rear, _rows(fit, sill, fit["hardware"]["beltY"])


def _striker_x(fit, skin_x, rear):
    latch = fit["hardware"]["latchY"]
    return skin_x(latch, rear(latch)) - fit["hardware"]["thickness"] * .5


def _inset(fit):
    """How far the jamb and door returns stand in from skin_x: a decimated LOD's paint lies a few mm inside it."""
    return fit["hardware"].get("inset", .002)


def _jambs(fit, skin_x):
    """Fixed rear and sill jamb returns (skin in by the door's depth, just behind the cut planes), a seal bead on
    each, and the striker on the rear jamb."""
    hw, sill, gap, inset = fit["hardware"], fit["sillY"], GAP, _inset(fit)
    front, rear, ys = _cut_lines(fit)
    if "jambMinY" in hw:                               # the rear jamb stops above a wheel arch the cut runs into
        ys = [_lerp(hw["jambMinY"], hw["beltY"], j / 8) for j in range(9)]
    depth = hw["thickness"] + .012
    out = [_slab([[(skin_x(y, rear(y)) - inset - depth * i / 2, y, rear(y) + gap) for i in range(3)] for y in ys],
                 (0, 0, .004))]
    zs = [_lerp(front(sill), hw.get("sillRearZ", rear(sill)), k / 12) for k in range(13)]
    s_in, s_depth = hw.get("sillInset", inset), hw.get("sillDepth", depth)
    out.append(_slab([[(skin_x(sill, z) - s_in - s_depth * i / 2, sill - gap, z) for i in range(3)] for z in zs],
                     (0, -.004, 0)))
    seal = hw["seal"]
    out.append(_slab([[(skin_x(y, rear(y)) - depth * .55 + o, y, rear(y) + gap - .004) for o in (-seal, seal)]
                      for y in ys], (0, 0, -.004)))
    out.append(_slab([[(skin_x(sill, z) - depth * .55 + o, sill - gap + .004, z) for o in (-seal, seal)] for z in zs],
                     (0, -.004, 0)))
    latch, sx = hw["latchY"], _striker_x(fit, skin_x, rear)
    out.append(_box((sx, latch, rear(latch) + gap), (sx, latch, rear(latch) - .012), .007))
    return out


def _door_box(fit, skin_x):
    """Door box: inner skin `thickness` inside the outer skin, closed by front, rear and bottom returns and a belt
    cap, and the latch on the rear face."""
    hw, gap, t, inset = fit["hardware"], GAP, fit["hardware"]["thickness"], _inset(fit)
    front, rear, _ = _cut_lines(fit)
    draft = hw.get("draft", 0.0)                       # shut faces lean into the door at depth, to clear the swing
    step = hw.get("frontStep", 0.0)                    # the front face stands back of the cut, clear of the fender lip
    lo, hi = hw.get("boxLoY", fit["sillY"] + gap), hw["beltY"]
    zrow = lambda y, lean=0.0: [_lerp(front(y) + gap + step + lean, rear(y) - gap - lean, k / 12) for k in range(13)]
    rows = _rows(fit, lo, hi)
    slope = hw.get("boxLoSlope", 0.0)                  # the bottom follows a door sill that rises along z; belt stays
    at = lambda depth, y, z: (lambda ly: (skin_x(ly, z) - depth, ly, z))(y + slope * z * (hi - y) / (hi - lo))
    out = [_slab([[at(t, y, z) for z in zrow(y, draft)] for y in rows], (.004, 0, 0))]
    for edge, d, lean in ((lambda y: front(y) + gap + step, (0, 0, .004), draft), (lambda y: rear(y) - gap, (0, 0, -.004), -draft)):
        out.append(_slab([[at(inset + (t - inset) * i / 2, y, edge(y) + lean * i / 2) for i in range(3)] for y in rows], d))
    for y, d in ((lo, (0, .004, 0)), (hi, (0, -.004, 0))):
        out.append(_slab([list(c) for c in zip(*[[at(inset + (t - inset) * i / 2, y, z) for z in zrow(y, draft * i / 2)]
                                                  for i in range(3)])], d))
    latch, sx = hw["latchY"], _striker_x(fit, skin_x, rear)
    back = rear(latch) - gap - draft * .5               # on the rear face, which the draft leans in at mid-depth
    out.append(_box((sx, latch, back), (sx, latch, back - .02), .009))
    return out


def conventional_door(fit, skin_x):
    """Right-hand hardware for a front-hinged door. skin_x(y, z) is the body's outer half-width there.

    Returns {"fixed": mesh, "leaf": mesh, "links": {name: (origin, mesh in the link's frame)}}.
    """
    hw = fit["hardware"]
    sill, belt = fit["sillY"], hw["beltY"]
    px, pz = fit["pivot"][0], fit["pivot"][2]
    kr, kh, t = hw["knuckleR"], hw["knuckleH"], hw["thickness"]
    gap = GAP
    front, _, ys = _cut_lines(fit)
    pillar = pz - kr - hw["pillarGap"]                 # hinge pillar face, ahead of the fixed knuckles
    inboard = px - hw["pillarDepth"]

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
    fixed += _jambs(fit, skin_x)

    # Hinges: fixed knuckle below, door knuckle above, one pin through both; arms to the pillar and to the door face.
    arms = hw.get("hingeArms") or [None] * len(hw["hingeY"])
    for hy, arm in zip(hw["hingeY"], arms):
        fixed.append(_cyl(px, pz, hy - kh, hy, kr))
        fixed.append(_cyl(px, pz, hy - kh - .006, hy + kh + .006, kr * .35, 8))
        fixed.append(_box((px, hy - kh * .5, pz - kr * .5), (px, hy - kh * .5, pillar - .002), .009))
        leaf.append(_cyl(px, pz, hy, hy + kh, kr))
        if arm:
            bend, end = tuple(arm[0]), tuple(arm[1])
        else:
            door_face = (skin_x(hy, front(hy)) - t * .5, hy + kh * .5, front(hy) + gap)
            bend = (door_face[0] - t * .4, hy + kh * .5, _lerp(pz, door_face[2], .45))
            end = (door_face[0], door_face[1], door_face[2] + .006)
        leaf.append(_box((px, hy + kh * .5, pz + kr * .5), bend, .008))
        leaf.append(_box(bend, end, .008))

    leaf += _door_box(fit, skin_x)

    links = {}
    for link in fit.get("links", []):
        body, door = link["body"], link["door"]
        reach = [d - b for b, d in zip(body, door)]
        length = math.sqrt(sum(c * c for c in reach))
        far = [c * (length + hw.get("strapTail", .08)) / length for c in reach]
        links[link["node"]] = (tuple(body), _merge(_box((0, 0, 0), tuple(far), .005),
                                                   _box((0, 0, 0), tuple(c * .02 / length for c in reach), .011)))
    return {"fixed": _merge(*fixed), "leaf": _merge(*leaf), "links": links}


def _build(collection, pieces, material, part, node):
    """Both sides' nodes from a door's right-hand pieces, named per the contract above. A link's optional third
    piece is its rod, a child mesh `<rod>_<s>` the rig slides along the link (a telescoping strut)."""
    for side, tag in ((-1, "l"), (1, "r")):
        flip = mirror if side < 0 else (lambda mesh: mesh)
        part("door_hinge_fixed_" + tag, collection, *flip(pieces["fixed"]), material)
        part("door_hinge_leaf_" + tag, collection, *flip(pieces["leaf"]), material)
        for name, (origin, bar, *rod) in pieces["links"].items():
            pivot = node(f"{name}_{tag}", collection, pos=(side * origin[0], origin[1], origin[2]))
            part(f"{name}_bar_{tag}", collection, *flip(bar), material, pivot)
            for rod_name, mesh in rod:
                part(f"{rod_name}_{tag}", collection, *flip(mesh), material, pivot)


def build_conventional_door(collection, fit, skin_x, material, part, node):
    """Both sides' nodes from conventional_door()."""
    _build(collection, conventional_door(fit, skin_x), material, part, node)


def _tube(p0, p1, r, n=SIDES_OF_KNUCKLE):
    """Capped round bar from p0 to p1 (any direction): a knuckle, pin or strut on a tilted axis."""
    ax = _norm([b - a for a, b in zip(p0, p1)])
    u = _norm(_cross(ax, (0.0, 1.0, 0.0) if abs(ax[1]) < .9 else (1.0, 0.0, 0.0)))
    v = _cross(ax, u)
    ring = lambda p: [tuple(p[i] + r * (math.cos(2 * math.pi * k / n) * u[i] + math.sin(2 * math.pi * k / n) * v[i])
                            for i in range(3)) for k in range(n)]
    verts = ring(p0) + ring(p1)
    faces = [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]      # u x v = ax: this order faces out
    faces += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    return verts, faces


def hinge_axis(fit):
    """Right-hand pin axis of a fixed-axis door: the open orientation (euler YXZ, as doorPose) as one turn.
    Returns (unit axis pointing up, signed angle about it)."""
    (cx, sx_), (cy, sy), (cz, sz) = [(math.cos(a / 2), math.sin(a / 2)) for a in fit["euler"]]
    q = (sx_ * cy * cz + cx * sy * sz, cx * sy * cz - sx_ * cy * sz, cx * cy * sz - sx_ * sy * cz)
    w = cx * cy * cz + sx_ * sy * sz
    angle = 2 * math.atan2(math.sqrt(sum(c * c for c in q)), w)
    axis = _norm(q)
    return (axis, angle) if axis[1] >= 0 else (tuple(-c for c in axis), -angle)


def _turn(p, origin, axis, angle):
    """p turned by `angle` about the line through origin along the unit axis (Rodrigues)."""
    d = [a - o for a, o in zip(p, origin)]
    c, s = math.cos(angle), math.sin(angle)
    k = sum(a * b for a, b in zip(axis, d))
    x = _cross(axis, d)
    return tuple(o + d[i] * c + x[i] * s + axis[i] * k * (1 - c) for i, o in enumerate(origin))


def dihedral_door(fit, skin_x):
    """Right-hand hardware for a dihedral door turning about one tilted pin axis (fit.fixedAxis), same return as
    conventional_door(). The rig's doorPose turns the door about this axis, so the knuckles stay co-axial."""
    hw = fit["hardware"]
    kr, kh = hw["knuckleR"], hw["knuckleH"]
    gap = GAP
    front, _, ys = _cut_lines(fit)
    axis, angle = hinge_axis(fit)
    pivot = tuple(fit["pivot"])
    at = lambda s: tuple(p + a * s for p, a in zip(pivot, axis))
    depth = hw["thickness"] + .012

    # Front jamb return and its seal (a dihedral door has no hinge pillar in the cut), then rear and sill jambs.
    fixed = [_slab([[(skin_x(y, front(y)) - _inset(fit) - depth * i / 2, y, front(y) - gap) for i in range(3)] for y in ys],
                   (0, 0, -.004)),
             _slab([[(skin_x(y, front(y)) - depth * .55 + o, y, front(y) - gap + .004) for o in (-hw["seal"], hw["seal"])]
                    for y in ys], (0, 0, .004))]
    fixed += _jambs(fit, skin_x)
    # Body bracket: fixed knuckle before each station on one pin, a leg from each down to its foot, a base plate
    # along the feet.
    stations, feet = hw["hingeS"], [tuple(f) for f in hw["bracketFeet"]]
    for s, foot in zip(stations, feet):
        fixed.append(_tube(at(s - kh), at(s), kr))
        fixed.append(_box(at(s - kh * .5), foot, .007))
    fixed.append(_tube(at(min(stations) - kh - .006), at(max(stations) + kh + .006), kr * .35, 8))
    fixed += [_box(a, b, .009) for a, b in zip(feet, feet[1:])]
    # A lug under each link's body end, from its foot on the body.
    for link in fit.get("links", []):
        if link["node"] in hw.get("mounts", {}):
            fixed.append(_box(tuple(hw["mounts"][link["node"]]), tuple(link["body"]), .008))

    # Door leaf: plate along the door's front edge, door knuckle after each station, gooseneck to the plate.
    e0, e1 = [tuple(p) for p in hw["leafEdge"]]
    leaf = _door_box(fit, skin_x) + [_box(e0, e1, .005)]
    run = [b - a for a, b in zip(e0, e1)]
    for s in stations:
        leaf.append(_tube(at(s), at(s + kh), kr))
        knuckle = at(s + kh * .5)
        k = max(0.0, min(1.0, sum((c - a) * r for c, a, r in zip(knuckle, e0, run)) / sum(r * r for r in run)))
        leaf.append(_box(knuckle, tuple(a + r * k for a, r in zip(e0, run)), .007))

    # Links: a rigid arm is one bar; a link with a rod is a gas strut, its tube and rod sized from the stroke over
    # the full turn so the rod never leaves the tube and the tube never reaches the door end.
    links = {}
    for link in fit.get("links", []):
        body, door = tuple(link["body"]), tuple(link["door"])
        reach = [d - b for b, d in zip(body, door)]
        length = math.sqrt(sum(c * c for c in reach))
        unit = [c / length for c in reach]
        point = lambda l: tuple(c * l for c in unit)
        eye = _box((0, 0, 0), point(.02), .009)
        if "rod" not in link:
            links[link["node"]] = (body, _merge(_box((0, 0, 0), point(length), .005), eye))
            continue
        lengths = [math.dist(body, _turn(door, pivot, axis, angle * k / 64)) for k in range(65)]
        tube = min(lengths) - .02
        rod = max(lengths) - tube + .02
        links[link["node"]] = (body, _merge(_tube((0, 0, 0), point(tube), hw["strutR"]), eye),
                               (link["rod"], _tube(point(length - rod), point(length), hw["strutR"] * .5, 8)))
    return {"fixed": _merge(*fixed), "leaf": _merge(*leaf), "links": links}


def build_dihedral_door(collection, fit, skin_x, material, part, node):
    """Both sides' nodes from dihedral_door()."""
    _build(collection, dihedral_door(fit, skin_x), material, part, node)
