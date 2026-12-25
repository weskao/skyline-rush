"""TOK-BUS-01 seat: one parametric builder for every seat in the bus (SPEC.md "Seats (F)", .claude/rules/prop-reuse.md).

Seat-local three.js frame: origin on the floor (or the platform) at the centre of the seat's footprint, Y up, the seat
faces -Z, +X is the occupant's right. The upholstery mesh is the seat object itself; the trim, metal, plinth and rail
parts are its children, so one seat moves as one node. Built in the POST phase (true metres): contours stay exact.
Shapes from bus-interior/longitudinal-cutaway.webp (side profile, heights), doors-rear-cross-sections.webp (back frame,
plinths, rear bench) and driver-and-front-entry.webp (driver seat).

Knobs
  variant   standard | priority | foldup | rear | driver_seat: material and the foldup / driver shapes
  width     across the seat, all places (m); places: seats in one unit (2 = double, 5 = rear bench)
  depth     front edge of the cushion to the back's foot (m)
  seat_h    cushion top above the plinth top (or the floor when plinth is 0)
  back_h    back top above the cushion top; recline: back tilt (rad)
  bolster   side-bolster rise of cushion and back (m); piping: depth of the seam between places (m)
  headrest  separate headrest on two posts (driver); grab: metal grab loop over the back top
  armrest   black armrest loop on the aisle side; aisle: local x side the aisle is on (+1 / -1)
  mount     pedestal (aisle leg + wall cantilever) | plinth (box on the floor, leg + cantilever on it) |
            bench (box base) | wall (foldup) | driver (suspension base on rails)
  plinth    height of the plinth / bench base / driver suspension (m); frame: metal tube radius (m)

Variant nodes:
  seat_standard_<nn>, seat_priority_<nn>, seat_foldup_<nn>, seat_rear_<nn>, driver_seat; children
  <name>_shell (bus_trim), <name>_frame (bus_rim), <name>_plinth (bus_floor), <name>_rail (bus_pole, foldup only)

Used by:
  assets-src/tokyo-bus/build/seating.py (every TOK-BUS-01 seat, layout from overhead-floor-plan.webp)
"""
import math

import bpy
import numpy as np

from bus_dims import MATERIALS
from bus_geom import box, cylinder, loft, merge, part
from roadster_geom import to_blender

T, BT = 0.10, 0.075        # cushion and back thickness
TILE = 0.16                # metres per repeat of the weave texture (128 px: about 800 px per metre)
PRIORITY_BLUE = False      # the references draw no blue priority seat: priority keeps the green moquette


def _stations(width, places):
    """(x, kind) across the seat: rounded ends, outer side bolsters, a mid per place and a seam between places."""
    w = width / places
    out = [(-width / 2, "edge"), (-width / 2 + 0.035, "bolster")]
    for i in range(places):
        out.append((-width / 2 + (i + 0.5) * w, "mid"))
        if i < places - 1:
            out.append((-width / 2 + (i + 1) * w, "seam"))
    return out + [(width / 2 - 0.035, "bolster"), (width / 2, "edge")]


def _tilt(pivot, angle):
    """Rotate (z, y) about pivot (z, y) by angle: positive leans the top back (+Z), pi/2 folds a cushion up."""
    pz, py = pivot
    c, s = math.cos(angle), math.sin(angle)
    return lambda z, y: (pz + (z - pz) * c + (y - py) * s, py + (y - py) * c - (z - pz) * s)


def _loft_x(stations, ring, face, push, bolster, piping, xform=None):
    """Sweep a side-profile ring (z, y) across x. `face` indices move along `push` (dz, dy): out at the side bolsters,
    in at the seams; the end rings shrink toward their centre so the ends read rounded."""
    cz, cy = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
    rings = []
    for x, kind in stations:
        k = {"bolster": bolster, "seam": -piping}.get(kind, 0.0)
        pts = [(z + push[0] * k, y + push[1] * k) if i in face else (z, y) for i, (z, y) in enumerate(ring)]
        if kind == "edge":
            pts = [(cz + (z - cz) * 0.8, cy + (y - cy) * 0.8) for z, y in pts]
        if xform:
            pts = [xform(z, y) for z, y in pts]
        rings.append([(x, y, z) for z, y in pts])
    return loft(rings, close=True)


def _tube(points, r, n=6):
    return merge(*[cylinder(a, b, r, r, n, cap=False) for a, b in zip(points, points[1:])])


def _upholstery(width, depth, places, H, back_h, bolster, piping, recline, one_cushion):
    """Cushion (front roll, dished top) and back (lumbar bulge, rounded top) with the back shell behind it.
    one_cushion: a single cushion under every place (the rear bench in overhead-floor-plan.webp)."""
    st, zf = _stations(width, places), -depth / 2
    z0 = depth / 2 - BT                     # the back's front face at its foot
    zr = z0 + 0.01                          # the cushion tucks under the back
    cushion = _loft_x(_stations(width, 1) if one_cushion else st, [(zr, H - T), (zf + 0.035, H - T), (zf, H - 0.5 * T), (zf + 0.03, H),
                           (zf + 0.55 * (zr - zf), H - 0.014), (zr, H - 0.004)], (3, 4, 5), (0, 1), bolster, piping)
    yb, yt = H - 0.05, H + back_h
    h, tilt = yt - yb, _tilt((z0 + BT, yb), recline)
    back = _loft_x(st, [(z0 + BT, yb), (z0, yb), (z0 - 0.02, yb + 0.32 * h), (z0 - 0.005, yb + 0.8 * h),
                        (z0 + 0.3 * BT, yt), (z0 + BT, yt - 0.03)], (2, 3, 4), (-1, 0), bolster, piping, tilt)
    zs = z0 + BT
    shell = _loft_x([(-width / 2 - 0.006, ""), (width / 2 + 0.006, "")],
                    [(zs - 0.01, yb - 0.04), (zs + 0.018, yb - 0.04), (zs + 0.018, yt - 0.03), (zs - 0.012, yt + 0.012)],
                    (), (0, 0), 0, 0, tilt)
    return [cushion, back], [shell], tilt, (z0, yb, yt)


def _seated(width, depth, places, seat_h, back_h, bolster, piping, recline, headrest, grab, armrest, mount, plinth,
            aisle, frame):
    H, zf = plinth + seat_h, -depth / 2
    up, shell, tilt, (z0, yb, yt) = _upholstery(width, depth, places, H, back_h, bolster, piping, recline,
                                                 mount == "bench")
    metal, base = [], []
    zs = z0 + BT
    if grab:   # the metal loop over the back top (doors-rear-cross-sections.webp), the standees' grab handle
        a, b = width / 2 + 0.006, width / 2 - 0.045
        pts = [tilt(zs + 0.01, y) for y in (yt - 0.13, yt + 0.035)]
        metal.append(_tube([(-a, pts[0][1], pts[0][0]), (-b, pts[1][1], pts[1][0]),
                            (b, pts[1][1], pts[1][0]), (a, pts[0][1], pts[0][0])], frame, 5))
    if headrest:   # separate pad on two posts (driver)
        hz, hy = tilt(z0 + BT / 2, yt + 0.05)
        metal += [cylinder((x, yt - 0.04, z0 + BT / 2), (x, hy, hz), 0.009, 0.009, 6, cap=False) for x in (-0.08, 0.08)]
        hr = [(0.045, -0.06), (-0.035, -0.06), (-0.045, 0.0), (-0.03, 0.09), (0.04, 0.09), (0.05, 0.0)]
        up.append(_loft_x(_stations(0.28, 1), [(hz + dz, hy + dy) for dz, dy in hr], (2, 3), (-1, 0), 0.012, 0))
    if armrest:
        ax = aisle * (width / 2 + 0.014)
        shell.append(_tube([(ax, H + 0.17, z0 - 0.01), (ax, H + 0.17, zf + 0.13), (ax, H - 0.03, zf + 0.07)], 0.014, 5))
    beam_y = H - T - 0.045
    metal.append(box(-width / 2 + 0.03, width / 2 - 0.03, beam_y, H - T, -0.06, z0))
    if mount in ("pedestal", "plinth"):
        lx = aisle * (width / 2 - 0.07)
        metal.append(cylinder((lx, plinth, zf + 0.2), (lx, beam_y, zf + 0.2), 0.022, 0.022, 6, cap=False))
        metal.append(box(lx - 0.05, lx + 0.05, plinth, plinth + 0.012, zf + 0.15, zf + 0.25))   # bolted foot plate
        wx = -aisle * (width / 2 - 0.02)   # cantilever bracket to the wall rail
        metal.append(box(min(wx, wx - aisle * 0.05), max(wx, wx - aisle * 0.05), beam_y - 0.1, H - T, -0.08, 0.08))
    if mount == "plinth":   # tub or platform box under the seat (doors-rear-cross-sections.webp), metal-edged
        base.append(box(-width / 2 - 0.01, width / 2 + 0.01, 0.0, plinth, zf + 0.03, depth / 2 + 0.02))
        metal.append(box(-width / 2 - 0.012, width / 2 + 0.012, plinth - 0.014, plinth + 0.004, zf + 0.02, zf + 0.04))
    if mount == "bench":    # brushed panel base (rear bench, doors-rear-cross-sections.webp right panel)
        metal.append(box(-width / 2 + 0.01, width / 2 - 0.01, 0.0, H - T, zf + 0.06, depth / 2))
    if mount == "driver":   # suspension base on seat rails
        shell.append(box(-0.17, 0.17, 0.03, H - T, -0.17, 0.15))
        metal += [box(x - 0.015, x + 0.015, 0.0, 0.03, -0.24, 0.2) for x in (-0.15, 0.15)]
    return {"upholstery": up, "shell": shell, "frame": metal, "plinth": base}


def _foldup(width, depth, seat_h, back_h, bolster, frame):
    """Wheelchair-area fold-up seat, folded as drawn: back pad on the wall, cushion swung up against it showing its
    metal pan, a yellow grab rail around the unit (overhead-floor-plan.webp). Footprint about 0.22 m off the wall."""
    st, H = _stations(width, 1), seat_h
    z0 = 0.11 - BT
    zh = z0 - T - 0.012                    # hinge in front of the back pad
    yb, yt = H - 0.02, H + back_h
    back = _loft_x(st, [(z0 + BT, yb), (z0, yb), (z0 - 0.015, yb + 0.3 * (yt - yb)), (z0 - 0.005, yt - 0.06),
                        (z0 + 0.3 * BT, yt), (z0 + BT, yt - 0.03)], (2, 3), (-1, 0), bolster * 0.5, 0)
    fold = _tilt((zh, H - T), math.pi / 2)
    cushion = _loft_x(st, [(zh, H - T), (zh - depth + 0.035, H - T), (zh - depth, H - 0.5 * T),
                           (zh - depth + 0.03, H), (zh - 0.5 * depth, H - 0.01), (zh, H - 0.004)],
                      (3, 4, 5), (0, 1), bolster * 0.5, 0, fold)
    pan = box(-width / 2 + 0.02, width / 2 - 0.02, H - T + 0.01, H - T + depth - 0.01, zh - 0.012, zh - 0.002)
    hinges = [box(x - 0.025, x + 0.025, H - T - 0.06, H - T + 0.04, zh - 0.02, 0.11) for x in (-width / 2 + 0.06,
                                                                                              width / 2 - 0.06)]
    shell = box(-width / 2 - 0.01, width / 2 + 0.01, yb - 0.05, yt + 0.01, 0.11, 0.122)   # wall plate
    a, top, low = width / 2 + 0.06, yt + 0.09, H - T - 0.08
    rail = _tube([(-a, low, 0.06), (-a, top, 0.06), (a, top, 0.06), (a, low, 0.06)], frame * 1.6)
    rail = merge(rail, *[cylinder((x, y, 0.06), (x, y, 0.12), 0.012, 0.012, 4, cap=False) for x in (-a, a) for y in (low, top)])
    return {"upholstery": [back, cushion], "shell": [shell], "frame": [pan, *hinges], "plinth": [], "rail": [rail]}


def _uv(me):
    """Box-projected UVs in the seat's own frame, one weave repeat per TILE metres on every face."""
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        n = poly.normal
        u, v = ((1, 2), (0, 2), (0, 1))[max(range(3), key=lambda i: abs(n[i]))]
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co[u] / TILE, co[v] / TILE)


def seat(c, mats, name, pos, yaw=0.0, parent=None, variant="standard", width=0.80, depth=0.52, places=2, seat_h=0.44,
         back_h=0.40, bolster=0.018, piping=0.010, recline=0.19, headrest=False, grab=True, armrest=True,
         mount="pedestal", plinth=0.0, aisle=-1, frame=0.012):
    """One seat unit as the node `name` at `pos` (three.js), turned by `yaw` about Y. Defaults: the standard double."""
    if variant == "foldup":
        geo = _foldup(width, depth, seat_h, back_h, bolster, frame)
    else:
        geo = _seated(width, depth, places, seat_h, back_h, bolster, piping, recline, headrest, grab, armrest, mount,
                      plinth, aisle, frame)
    if variant == "driver_seat":   # black fabric: upholstery and shell are one trim mesh
        cover = mats["bus_trim"]
        geo["upholstery"] += geo.pop("shell")
    else:
        cover = mats["bus_seat_priority" if PRIORITY_BLUE and variant == "priority" else "bus_seat"]
    ob = part(name, c, *merge(*geo.pop("upholstery")), cover, parent)
    ob.location, ob.rotation_euler = to_blender(pos), (0.0, 0.0, yaw)
    if cover is not mats["bus_trim"]:
        ob["keep_uv"] = True
        _uv(ob.data)
    for suffix, mat in (("shell", "bus_trim"), ("frame", "bus_rim"), ("plinth", "bus_floor"), ("rail", "bus_pole")):
        if geo.get(suffix):
            part(name + "_" + suffix, c, *merge(*geo[suffix]), mats[mat], ob)
    return ob


def weave_texture(mats):
    """Dark-green moquette with a 2/2 twill and gold squiggles and flecks (the references' pattern), 128 px tiling,
    generated deterministically from the palette colour, packed, and wired into the seat material(s) as base colour."""
    for name in ("bus_seat", "bus_seat_priority") if PRIORITY_BLUE else ("bus_seat",):
        img = bpy.data.images.new(name + "_weave", 128, 128, alpha=False)
        img.pixels.foreach_set(_weave(np.array(MATERIALS[name][0])).ravel())
        img.pack()
        tree = mats[name].node_tree
        bsdf = next(nd for nd in tree.nodes if nd.type == "BSDF_PRINCIPLED")
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])


def _weave(base, n=128):
    """RGBA float pixels (sRGB) of one tile; `base` is the palette colour in linear RGB."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float64)
    noise = np.modf(np.sin(x * 12.9898 + y * 78.233) * 43758.5453)[0] % 1.0
    twill = 1.0 + 0.18 * np.where(((x + y) // 2) % 4 < 2, 1.0, -1.0) + 0.06 * np.cos(np.pi * x)
    col = base[None, None, :] * (twill * (0.9 + 0.2 * noise))[..., None]
    line = np.zeros((n, n))
    for y0, amp, k, ph in ((9, 7, 1, 0.0), (41, 10, 2, 1.3), (74, 6, 1, 2.2), (103, 9, 2, 4.0)):
        d = np.abs((y - (y0 + amp * np.sin(2 * np.pi * k * x / n + ph)) + n / 2) % n - n / 2)
        line = np.maximum(line, np.clip(1.15 - d, 0, 1) * (np.sin(2 * np.pi * 3 * x / n + y0) > -0.2))
    for x0, amp, ph in ((22, 6, 0.7), (88, 8, 3.1)):
        d = np.abs((x - (x0 + amp * np.sin(2 * np.pi * y / n + ph)) + n / 2) % n - n / 2)
        line = np.maximum(line, np.clip(1.15 - d, 0, 1) * (np.cos(2 * np.pi * 2 * y / n + x0) > 0.1))
    line = np.maximum(line, (noise > 0.992).astype(float))[..., None]
    col = col * (1 - 0.8 * line) + np.array((0.34, 0.24, 0.03)) * 0.8 * line
    srgb = np.where(col <= 0.0031308, 12.92 * col, 1.055 * np.power(np.maximum(col, 0), 1 / 2.4) - 0.055)
    return np.dstack([srgb, np.ones((n, n))]).astype(np.float32)
