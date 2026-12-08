"""Lamps and LED destination boards owner D (SPEC.md "Lamps and boards").

POST phase, true metres, so round lenses stay round. Emissive faces only, never a light object (vehicle-lighting.md);
the palette's emit strengths are kept. Every turn lamp and repeater on a side is a child of that side's
turn_signal_l / turn_signal_r (SHELL empties the runtime blinks). Lit faces and housings are SHELL; reflectors,
projector bowls, outer lenses and small bezels read only up close and are NEAR. The boards are in display.py.

Positions are measured on ref/front.png, ref/rear.png, ref/left.png and ref/right.png (87.8 px/m), each normalised to
the model's 2.49 m width where the drawing runs wider; tops and bottoms keep the turnaround's height above the ground.
"""
import math
from collections import defaultdict

from bus_dims import HALF_L, HALF_W_TRUE
from bus_geom import box, cylinder, extrude, merge, part
from display import board, ring, textures, wire
from roadster_geom import node

F, R = -HALF_L, HALF_L
SURFACES = {"front": (2, F, -1), "rear": (2, R, 1), "left": (0, -HALF_W_TRUE, -1), "right": (0, HALF_W_TRUE, 1)}

# Front unit, +X side (the -X unit mirrors it). Knobs: housing outline (outer edge, top, bottom and the swept inner
# corner as an ellipse quarter: centre x, radius x, radius y from the bottom edge), beams (x, y, reflector radius,
# lit radius), the outer turn lamp (x0, x1, y0, y1), the bumper position lamp (x0, x1, y0, y1), the turn lamp's wrap
# onto the flank (z0, z1, y0, y1), depths (proud housing, bezel lip, lens) and the lens segment count.
FRONT = {"outer": 1.20, "top": 0.92, "bottom": 0.60, "sweep": (0.72, 0.18, 0.32),
         "low": (0.975, 0.735, 0.083, 0.056), "high": (0.79, 0.735, 0.078, 0.034),
         "turn": (1.08, 1.18, 0.66, 0.86), "position": (0.85, 1.035, 0.38, 0.48), "wrap": (-4.95, -4.87, 0.70, 0.82),
         "proud": 0.035, "bezel": 0.018, "lip": 0.030, "segments": 16}
# Rear combination cluster, +X side. Knobs: x and y extent, cells top to bottom, margin and gap between cells, lit
# inset per cell (the tail cell's smaller face reads dimmer than the brake), proud depth.
REAR = {"x": (0.94, 1.175), "y": (0.82, 1.69), "cells": ("turn", "tail", "brake", "reverse"), "margin": 0.015,
        "gap": 0.012, "inset": {"turn": 0.012, "tail": 0.034, "brake": 0.012, "reverse": 0.02}, "proud": 0.03}
CELL_ROLE = {"turn": "turn", "tail": "tail", "brake": "tail", "reverse": "reverse"}
SIDE_LAMPS = (-3.03, -1.60, 2.22, 3.65)   # z: repeater ahead of the front arch, then markers around both arches

# role: (object name, collection, material, parent node) - {s} is the side letter.
ROLES = {
    "head": ("headlamp_{s}", "SHELL", "bus_lamp", "headlamp"),
    "turn": ("turn_signal_{s}_lamps", "SHELL", "bus_led", "turn_signal_{s}"),
    "tail": ("tail_light_{s}", "SHELL", "bus_light", "tail_light"),
    "reverse": ("reverse_lamps", "SHELL", "bus_lamp", None),
    "marker": ("marker_lamps", "SHELL", "bus_led", None),
    "rear_marker": ("rear_marker_lamps", "SHELL", "bus_light", None),
    "stop": ("stop_lamp_high", "SHELL", "bus_light", None),
    "plate": ("plate_lamp", "SHELL", "bus_lamp", None),
    "housing": ("lamp_housings", "SHELL", "bus_trim", None),
    "reflector": ("lamp_reflectors", "NEAR", "bus_mirror", None),
    "lens": ("lamp_lenses", "NEAR", "bus_glass", None),
    "bezel": ("lamp_bezels", "NEAR", "bus_trim", None),
    "board_glass": ("destination_glass", "NEAR", "bus_glass", None),
}


def slab(face, u0, u1, y0, y1, c0, c1):
    """Box on a body face: u along the face (x on the front and rear, z on the flanks), c out from the skin."""
    axis, plane, out = SURFACES[face]
    n0, n1 = sorted((plane + out * c0, plane + out * c1))
    return box(u0, u1, y0, y1, n0, n1) if axis == 2 else box(n0, n1, y0, y1, u0, u1)


def small_lamp(face, u, y, w, h, role, proud=0.012, rim=0.010):
    """Small lamp species: a lit block in a black bezel. Knobs: face, centre (u, y), size, proud depth, bezel rim.
    Variant nodes: side markers and repeaters, front clearance, rear clearance, high-mount stop, plate lamp.
    Used by: lamps.post."""
    return {role: [slab(face, u - w / 2, u + w / 2, y - h / 2, y + h / 2, -0.002, proud)],
            "bezel": [slab(face, u - w / 2 - rim, u + w / 2 + rim, y - h / 2 - rim, y + h / 2 + rim, -0.002, proud * 0.5)]}


def _outline(k, s, inset=0.0):
    """Housing outline (x, y), the swept inner corner as an ellipse quarter, shrunk by `inset` for the bezel."""
    cx, rx, ry = k["sweep"]
    bottom, top, outer = k["bottom"] + inset, k["top"] - inset, k["outer"] - inset
    arc = [(cx - (rx - inset) * math.sin(t), max(k["bottom"] + (ry - inset) * math.cos(t), bottom))
           for t in (math.radians(a) for a in (0, 20, 38, 55, 70, 82, 90))]
    return [(s * x, y) for x, y in [(outer, bottom), (outer, top)] + arc]


def front_unit(s, k=FRONT):
    """Front lamp unit species: housing, bezel, clear lens, reflector bowls, low and high beam lit faces, outer turn
    lamp with its wrap onto the flank, bumper position lamp. Knobs: FRONT. Variant nodes: headlamp_l / headlamp_r,
    the front turn lamps under turn_signal_l / _r. Used by: lamps.post, once per side (s = -1 left, +1 right)."""
    p, lip, out = k["proud"], k["lip"], defaultdict(list)
    face = F - p

    def at(inset, z):
        return [(x, y, z) for x, y in _outline(k, s, inset)]

    out["housing"].append(extrude(at(0, F + 0.002), (0, 0, -(p + 0.002))))
    out["bezel"].append(ring([at(0, face + 0.002), at(0, face - lip), at(k["bezel"], face - lip),
                              at(k["bezel"], face + 0.002)]))
    out["lens"].append(extrude(at(k["bezel"], face - lip + 0.006), (0, 0, 0.004)))
    n = k["segments"]
    for x, y, bowl, lit in (k["low"], k["high"]):
        out["reflector"].append(cylinder((s * x, y, face + 0.001), (s * x, y, face - 0.006), bowl, bowl * 0.94, n))
        out["head"].append(cylinder((s * x, y, face + 0.001), (s * x, y, face - 0.014), lit, lit * 0.9, n if lit > 0.04 else 12))
    x0, x1, y0, y1 = k["turn"]
    out["reflector"].append(slab("front", *sorted((s * x0, s * x1)), y0, y1, p - 0.001, p + 0.004))
    out["turn"].append(slab("front", *sorted((s * (x0 + 0.014), s * (x1 - 0.014))), y0 + 0.02, y1 - 0.02, p - 0.001, p + 0.010))
    z0, z1, wy0, wy1 = k["wrap"]
    side = "right" if s > 0 else "left"
    out["housing"].append(slab(side, z0 - 0.05, z1 + 0.02, wy0 - 0.03, wy1 + 0.03, -0.08, 0.017))
    out["turn"].append(slab(side, z0, z1, wy0, wy1, 0.016, 0.023))
    x0, x1, y0, y1 = k["position"]
    xs = sorted((s * x0, s * x1))
    out["housing"].append(slab("front", xs[0] - 0.02, xs[1] + 0.02, y0 - 0.015, y1 + 0.015, -0.002, 0.008))
    out["reflector"].append(slab("front", *xs, y0, y1, 0.007, 0.010))
    out["head"].append(slab("front", xs[0] + 0.012, xs[1] - 0.012, y0 + 0.012, y1 - 0.012, 0.009, 0.016))
    return out


def rear_cluster(s, k=REAR):
    """Rear combination lamp species: a black housing plate with lit cells (amber turn, red tail, red brake, white
    reverse) top to bottom, each on a mirror reflector, under one clear lens. Knobs: REAR. Variant nodes:
    tail_light_l / _r, reverse_lamps, the rear turn lamps under turn_signal_l / _r. Used by: lamps.post, per side."""
    xs = sorted((s * k["x"][0], s * k["x"][1]))
    (y0, y1), m, g, p = k["y"], k["margin"], k["gap"], k["proud"]
    cell = (y1 - y0 - 2 * m - (len(k["cells"]) - 1) * g) / len(k["cells"])
    out = defaultdict(list)
    out["housing"].append(slab("rear", *xs, y0, y1, -0.002, p))
    out["lens"].append(slab("rear", xs[0] + 0.006, xs[1] - 0.006, y0 + 0.006, y1 - 0.006, p + 0.016, p + 0.020))
    for i, name in enumerate(k["cells"]):
        top = y1 - m - i * (cell + g)
        a, b = xs[0] + m, xs[1] - m
        out["reflector"].append(slab("rear", a, b, top - cell, top, p - 0.001, p + 0.004))
        e = k["inset"][name]
        out[CELL_ROLE[name]].append(slab("rear", a + e, b - e, top - cell + e, top - e, p - 0.001, p + 0.012))
    return out


def _collect(into, side, parts):
    for role, meshes in parts.items():
        into[(role, side)].extend(meshes)


def lamps(into):
    for s, side in ((-1, "l"), (1, "r")):
        flank = "right" if s > 0 else "left"
        _collect(into, side, front_unit(s))
        _collect(into, side, rear_cluster(s))
        for i, z in enumerate(SIDE_LAMPS):
            _collect(into, side, small_lamp(flank, z, 0.56, 0.09, 0.055, "turn" if i == 0 else "marker"))
        _collect(into, side, small_lamp("front", s * 0.93, 2.855, 0.08, 0.028, "marker"))
        _collect(into, side, small_lamp("rear", s * 0.93, 2.855, 0.08, 0.028, "rear_marker"))
        # Rear bumper lamp: red at the outer end of a black recess, as ref/rear.png draws it.
        xs = sorted((s * 0.70, s * 0.95))
        into[("bezel", side)].append(slab("rear", *xs, 0.44, 0.54, -0.002, 0.008))
        into[("tail", side)].append(slab("rear", *sorted((s * 0.835, s * 0.935)), 0.455, 0.525, -0.002, 0.014))
    _collect(into, "l", small_lamp("rear", 0.0, 2.855, 0.11, 0.032, "stop"))
    _collect(into, "l", small_lamp("rear", 0.0, 0.902, 0.10, 0.016, "plate", proud=0.03, rim=0.012))


def post(cols, mats):
    shell = cols["SHELL"]
    groups = {name: node(name, shell) for name in ("headlamp", "tail_light", "turn_signals")}
    for side in "lr":
        groups["turn_signal_" + side] = node("turn_signal_" + side, shell, parent=groups["turn_signals"])
    into = defaultdict(list)
    lamps(into)
    # Boards: front above the windscreen, rear at the top of the rear face, left flank on the strip over the door.
    near, far = textures()
    wire(mats["bus_display"], near)
    wire(mats["bus_display_low"], far)
    into[("board_glass", "l")] += [board("destination_front", cols, mats, (0, 2.72, F), 1.40, 0.28, "-z"),
                                   board("destination_rear", cols, mats, (0, 2.645, R), 1.10, 0.26, "+z"),
                                   board("destination_side", cols, mats, (-HALF_W_TRUE, 2.615, -3.76), 1.00, 0.20, "-x")]
    merged = defaultdict(list)
    for (role, side), meshes in into.items():
        name, coll, mat, parent = ROLES[role]
        merged[(name.format(s=side), coll, mat, parent and parent.format(s=side))] += meshes
    for (name, coll, mat, parent), meshes in sorted(merged.items(), key=lambda item: item[0][0]):
        part(name, cols[coll], *merge(*meshes), mats[mat], groups.get(parent))
