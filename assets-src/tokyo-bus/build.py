"""Builds assets-src/tokyo-bus/tokyo-bus.blend and bounds.json from nothing (no downloads, no random seed, no
personal paths).

Run from the repo root:
  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-bus/build.py

Tokyo Afterdark's low-floor city bus (TOK-BUS-01, ref/*.png, asset-brief.md). Traffic now, a player vehicle later, so
it follows the playable-car contract (src/garage-model-rig.ts): the Roadster's node and material names, nose toward
-Z, origin on the ground, metres. The wheel pivots sit on the Roadster's contract numbers and a static `<wheel>_axle`
offset carries each hub out to the bus's own axle (the Crimson GT's mechanism). Only the LOW collection is created:
every object in the file ships. Mesh, node and material helpers are the Roadster's (assets-src/cars/roadster2/build).
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "cars", "roadster2", "build")]

from roadster_geom import cylinder, extrude, loft, merge, node, part, scale_body_width  # noqa: E402
from roadster_materials import make_materials  # noqa: E402
from roadster_parts import LIFT_PORTS, REAR_PORT_X, WHEELS, WHEEL_Y, WING_POS, HINGE  # noqa: E402

DESTINATION = "渋谷駅"

# Three.js car space: Y up, nose toward -Z, the passenger doors on the left (-X). Measured on ref/left.png at
# 87.8 px per metre (overall height 3.3 m with the roof unit, asset-brief.md SCALE).
HALF_L, HALF_W = 5.0, 1.3          # body 878 px long; front elevation 226 px wide
WIDTH_SCALE = 2.49 / (2 * HALF_W)  # Isuzu Erga body width, excluding mirrors
FLOOR, ROOF, AC_TOP = 0.30, 2.96, 3.29
GROUND = 0.02                      # tyre bottom, the Roadster's and the GT's ground offset
TYRE_R, TYRE_W, HUB_X = 0.48, 0.30, 1.10 * WIDTH_SCALE
HUB_Y = GROUND + TYRE_R
AXLE_Z = {"f": -2.36, "r": 2.86}   # front overhang 232 px, wheelbase 458 px
ARCH_R = 0.56
SILL, HEAD = 1.39, 2.70            # side window band
BAND_LO, BAND_HI = 0.76, 1.22      # green livery band
DOORS = ((-4.48, -3.12), (0.88, 2.10))   # left side, 143-262 px and 613-720 px behind the nose
NOZZLE = (0.45, 4.97)              # rear nozzles (y, z): under the rear bumper, one rigid offset from the contract ports

# name: (base colour rgb linear, metallic, roughness, extra). *_paint and *_light are driven by the runtime rig.
MATERIALS = {
    "bus_paint": ((0.76, 0.73, 0.64), 0.10, 0.32, {"coat": 0.6, "coat_rough": 0.12}),    # cream white shell
    "bus_livery": ((0.012, 0.065, 0.032), 0.10, 0.32, {"coat": 0.6, "coat_rough": 0.12}),  # dark green band
    "bus_glass": ((0.25, 0.39, 0.46), 0.16, 0.12, {"alpha": 0.31}),  # lightly tinted safety glass
    "bus_cabin": ((0.52, 0.32, 0.10), 0.04, 0.42, {"emit": (1.0, 0.68, 0.30), "emit_strength": 0.44}),
    "bus_mirror": ((0.77, 0.84, 0.88), 0.94, 0.095, {}),
    "bus_trim": ((0.015, 0.016, 0.018), 0.20, 0.50, {}),
    "bus_tire": ((0.03, 0.03, 0.035), 0.0, 0.82, {}),
    "bus_rim": ((0.62, 0.63, 0.64), 0.80, 0.34, {}),
    "bus_light": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.03, 0.03), "emit_strength": 2.6}),
    "bus_lamp": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.93, 0.80), "emit_strength": 3.5}),
    "bus_led": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.42, 0.02), "emit_strength": 1.8}),  # destination display
    "bus_nozzle": ((0.30, 0.30, 0.32), 0.90, 0.26, {}),
    "bus_fan": ((0.165, 0.219, 0.254), 0.65, 0.45, {}),
}


def box(x0, x1, y0, y1, z0, z1):
    return extrude([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, z1 - z0))


def rounded(half_w, y0, y1, r_top, r_bottom, n=4):
    """Cross-section ring in the x-y plane: a rectangle with rounded roof corners and tucked-under sills."""
    ring = []
    for cx, cy, r, a0 in ((half_w - r_top, y1 - r_top, r_top, 0), (-(half_w - r_top), y1 - r_top, r_top, 90),
                          (-(half_w - r_bottom), y0 + r_bottom, r_bottom, 180), (half_w - r_bottom, y0 + r_bottom, r_bottom, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            ring.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return ring


def hull(stations):
    """stations: (z, half width, y0, y1, top radius, bottom radius). A closed loft."""
    return loft([[(x, y, z) for x, y in rounded(w, y0, y1, rt, rb)] for z, w, y0, y1, rt, rb in stations], close=True)


def side_panel(side, outline, proud):
    """A thin panel on one flank from a (z, y) outline; `proud` is how far it stands off the shell."""
    x = side * (HALF_W - 0.004)
    return extrude([(x, y, z) for z, y in outline], (side * (proud + 0.004), 0, 0))


def cut(target, c, cutters, material):
    """Boolean difference (EXACT), so an arch or a door opening is one clean edge on an uncreased panel."""
    cutter = part("cutter", c, *merge(*cutters), material)
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    with bpy.context.temp_override(object=target, active_object=target):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(mesh)


def destination(name, c, material, centre, height, facing_front):
    """The LED destination text as a mesh, glyph outlines from Blender's bundled Noto Sans CJK (SIL OFL)."""
    curve = bpy.data.curves.new(name + "_text", "FONT")
    font = os.path.join(bpy.utils.system_resource("DATAFILES"), "fonts", "Noto Sans CJK Regular.woff2")
    curve.font = bpy.data.fonts.load(font)
    curve.body, curve.size, curve.resolution_u = DESTINATION, height, 2
    curve.align_x, curve.align_y, curve.fill_mode = "CENTER", "CENTER", "FRONT"
    curve.offset = 0.012 * height     # LED strokes read bolder than the regular weight
    curve.space_character = 1.12
    text = bpy.data.objects.new(name + "_text", curve)
    c.objects.link(text)
    mesh = bpy.data.meshes.new_from_object(text.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(text)
    bpy.data.curves.remove(curve)
    # The font's em box is not the glyph box: fit the measured glyph height, centred on the display.
    xs, ys = [v.co.x for v in mesh.vertices], [v.co.y for v in mesh.vertices]
    fit = height / (max(ys) - min(ys))
    mesh.transform(Matrix.Scale(fit, 4) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, 0)))
    x, y, z = centre
    # Read left to right by a viewer facing the display: from ahead of the bus (Blender +Y) or from behind it.
    turn = Matrix.Rotation(math.pi if facing_front else 0.0, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
    mesh.transform(Matrix.Translation((x, -z, y)) @ turn)
    mesh.name = name
    mesh.materials.append(material)
    ob = bpy.data.objects.new(name, mesh)
    c.objects.link(ob)
    return ob


def swoosh(z_tip, z_end):
    """Livery band outline (z, y): a tip behind the front wheel sweeping up into the band that runs to z_end."""
    rise = [(0.0, 0.0), (0.25, 0.30), (0.50, 0.59), (0.75, 0.80), (1.05, 0.96), (1.40, 1.0)]
    top = [(z_tip + dz, BAND_LO + (BAND_HI - BAND_LO) * t) for dz, t in rise]
    return top + [(z_end, BAND_HI), (z_end, BAND_LO)]


def build_cabin(c, mats):
    """Right-hand-drive low-floor layout, with an aisle between the seat banks."""
    seats, rails, lights = [], [], []
    for z in (-2.55, -1.45, -0.35, 2.55, 3.65):
        for x in (-0.84, 0.84):
            seats += [box(x - 0.25, x + 0.25, 1.07, 1.21, z - 0.33, z + 0.08),
                      box(x - 0.23, x + 0.23, 1.19, 1.78, z, z + 0.13)]
    for x in (-0.69, 0.69):
        for z in (-2.9, -0.5, 2.35, 4.05):
            rails.append(box(x - 0.016, x + 0.016, 0.47, 2.62, z - 0.016, z + 0.016))
            lights.append(box(x - 0.10, x + 0.10, 2.65, 2.68, z - 0.32, z + 0.32))
        rails.append(box(x - 0.018, x + 0.018, 2.35, 2.39, -3.1, 4.35))
        for z in (-2.65, -1.55, -0.4, 2.7, 3.55):
            rails.append(box(x - 0.012, x + 0.012, 2.22, 2.36, z - 0.012, z + 0.012))
            rails.append(cylinder((x, 2.19, z - 0.038), (x, 2.19, z + 0.038), 0.014, 0.014, 4))
    for z0, z1 in DOORS:
        rails.append(box(-1.25, -1.05, 0.435, 0.469, z0 + 0.08, z1 - 0.08))
        rails += [box(-0.99, -0.95, 0.47, 1.66, z - 0.022, z + 0.022) for z in (z0 + 0.13, z1 - 0.13)]

    floor = [box(-1.16, 1.16, 0.43, 0.46, -4.92, 2.18),
             box(-1.16, 1.16, 0.44, 0.66, 2.18, 2.48),
             box(-1.16, 1.16, 0.44, 0.86, 2.48, 4.92)]
    floor += [box(side * 0.83, side * 1.175, 0.44, 1.07, z - 0.55, z + 0.55)
              for side in (-1, 1) for z in AXLE_Z.values()]
    rails += [box(-0.58, 0.58, y, y + 0.012, z, z + 0.036) for y, z in ((0.66, 2.18), (0.86, 2.48))]
    part("cabin_floor", c, *merge(*floor), mats["bus_trim"])
    driver = [box(0.41, 1.10, 1.13, 1.52, -4.86, -4.52), box(0.45, 0.97, 1.08, 1.22, -4.16, -3.69),
              box(0.45, 0.97, 1.21, 1.98, -3.79, -3.64),
              box(0.14, 0.39, 0.46, 1.20, -4.40, -4.06), box(0.17, 0.36, 1.20, 1.28, -4.36, -4.14)]
    hub = (0.72, 1.60, -4.58)
    for i in range(10):
        a, b = (2 * math.pi * j / 10 for j in (i, i + 1))
        ends = [(hub[0] + 0.18 * math.cos(angle), hub[1] + 0.13 * math.sin(angle),
                 hub[2] + 0.12 * math.sin(angle)) for angle in (a, b)]
        driver.append(cylinder(*ends, 0.018, 0.018, 4, cap=False))
    part("driver_station", c, *merge(*driver), mats["bus_trim"])
    part("cabin_seats", c, *merge(*seats), mats["bus_livery"])
    part("cabin_rails", c, *merge(*rails), mats["bus_cabin"])
    part("cabin_windows", c, *merge(*lights), mats["bus_cabin"])


def build_bus(c, mats):
    P, L, G, T = mats["bus_paint"], mats["bus_livery"], mats["bus_glass"], mats["bus_trim"]
    front, rear = -HALF_L, HALF_L
    arches = [cylinder((s * 0.85, HUB_Y, z), (s * 1.5, HUB_Y, z), ARCH_R, ARCH_R, 32) for z in AXLE_Z.values() for s in (-1, 1)]

    body = part("body", c, *hull([
        (front, HALF_W - 0.07, FLOOR + 0.05, ROOF - 0.07, 0.20, 0.08), (front + 0.07, HALF_W, FLOOR, ROOF, 0.22, 0.08),
        (rear - 0.06, HALF_W, FLOOR, ROOF, 0.22, 0.08), (rear, HALF_W - 0.06, FLOOR + 0.04, ROOF - 0.06, 0.20, 0.08),
    ]), P)
    cut(body, c, arches, P)
    cut(body, c, [box(-1.17, 1.17, 0.44, 2.73, front + 0.05, rear - 0.05)], P)
    cut(body, c, [box(-1.4, 1.4, SILL, HEAD, front + 0.35, rear - 0.25)], P)
    cut(body, c, [box(-1.15, 1.15, 1.29, 2.53, front - 0.05, front + 0.12),
                  box(-1.05, 1.05, 2.12, 2.59, rear - 0.12, rear + 0.05)], P)
    cut(body, c, [box(-1.4, -1.12, 0.42, 2.46, z0, z1) for z0, z1 in DOORS], P)

    # Green livery: the front band wraps the corners, each flank carries the swoosh from behind the front wheel aft.
    livery = [box(-HALF_W + 0.07, HALF_W - 0.07, 0.78, 1.29, front - 0.008, front + 0.01),
              box(-HALF_W + 0.06, HALF_W - 0.06, BAND_LO, BAND_HI, rear - 0.01, rear + 0.008),
              side_panel(-1, [(front + 0.07, 0.78), (DOORS[0][0], 0.78), (DOORS[0][0], 1.29), (front + 0.07, 1.29)], 0.006),
              side_panel(1, [(front + 0.07, 0.78), (-4.2, 0.78), (-4.2, 1.29), (front + 0.07, 1.29)], 0.006)]
    livery += [side_panel(s, swoosh(AXLE_Z["f"] + ARCH_R + 0.02, rear - 0.06), 0.006) for s in (-1, 1)]
    band = part("livery", c, *merge(*livery), L)
    cut(band, c, arches + [box(-HALF_W - 0.1, -HALF_W + 0.1, 0.2, 2.6, DOORS[1][0] - 0.03, DOORS[1][1] + 0.03)], L)

    # Frame the apertures and place thin glass just outside them.
    glass = [box(-1.16, 1.16, 1.28, 2.54, front - 0.014, front - 0.009),
             box(-1.06, 1.06, 2.11, 2.60, rear + 0.009, rear + 0.014)]
    trim = [box(-0.86, 0.86, 2.56, 2.90, front - 0.014, front + 0.01),
            box(-0.62, 0.62, 2.50, 2.78, rear - 0.01, rear + 0.016),
            box(-0.30, 0.30, 0.47, 0.60, front - 0.012, front + 0.01)]
    mirrors = []
    for side in (-1, 1):
        def strip(z0, z1, y0, y1, proud=0.016):
            return side_panel(side, [(z0, y0), (z1, y0), (z1, y1), (z0, y1)], proud)

        bays = [(front + 0.33, rear - 0.23)]
        if side < 0:
            bays = [(front + 0.33, DOORS[0][0]), (DOORS[0][1], DOORS[1][0]), (DOORS[1][1], rear - 0.23)]
            for z0, z1 in DOORS:
                mid = (z0 + z1) / 2
                glass.append(strip(z0, z1, 0.42, HEAD, 0.007))
                trim += [strip(z - 0.026, z + 0.026, 0.40, HEAD + 0.02) for z in (z0, mid, z1)]
                trim += [strip(z0, z1, y, y + 0.052) for y in (0.39, 2.40, HEAD - 0.03)]
        for z0, z1 in bays:
            glass.append(strip(z0, z1, SILL - 0.01, HEAD + 0.01, 0.007))
            trim += [strip(z0, z1, y - 0.033, y + 0.033) for y in (SILL, 2.36, HEAD)]
            trim += [strip(z - 0.026, z + 0.026, SILL, HEAD) for z in (z0, z1)]
        pillars = (-2.93, -1.84, -0.62, 0.67, 2.35, 3.56) if side < 0 else (-3.72, -2.50, -1.23, 0.08, 1.40, 2.68, 3.90)
        trim += [strip(z - 0.038, z + 0.038, SILL, HEAD) for z in pillars]
        grille = 4.12 if side < 0 else 4.32
        trim += [strip(grille, 4.75, 0.51 + i * 0.080, 0.54 + i * 0.080, 0.013) for i in range(8)]
        trim.append(box(side * 0.64, side * 1.14, 0.57, 0.81, front - 0.006, front + 0.01))
        trim.append(cylinder((side * 1.21, 2.63, front + 0.04), (side * 1.50, 2.52, front - 0.30), 0.024, 0.024, 6))
        trim.append(box(side * 1.39, side * 1.61, 1.97, 2.52, front - 0.34, front - 0.26))
        mirrors.append(box(side * 1.414, side * 1.586, 2.004, 2.486, front - 0.261, front - 0.251))
        trim.append(cylinder((side * 0.97, 1.32, front - 0.023), (side * 0.30, 1.86, front - 0.023), 0.018, 0.012, 4))
    trim += [box(-1.18, 1.18, y - 0.025, y + 0.025, front - 0.020, front - 0.005) for y in (1.28, 2.54)]
    trim += [box(x - 0.025, x + 0.025, 1.28, 2.54, front - 0.020, front - 0.005) for x in (-1.16, 1.16)]
    part("glass", c, *merge(*glass), G)
    part("mirror_lenses", c, *merge(*mirrors), mats["bus_mirror"])
    part("trim", c, *merge(*trim), T)
    build_cabin(c, mats)

    # Roof air-conditioning unit, 2.85 m to 6.13 m behind the nose, with its two intake grille banks.
    part("roof_unit", c, *hull([(-2.15, 0.70, ROOF - 0.05, AC_TOP - 0.06, 0.10, 0.02), (-2.0, 0.82, ROOF - 0.05, AC_TOP, 0.12, 0.02),
                                (0.98, 0.82, ROOF - 0.05, AC_TOP, 0.12, 0.02), (1.13, 0.70, ROOF - 0.05, AC_TOP - 0.06, 0.10, 0.02)]), P)
    part("roof_grilles", c, *merge(*[box(x0, x0 + 0.42, AC_TOP - 0.004, AC_TOP + 0.006, z0, z0 + 1.0)
                                     for x0 in (-0.60, 0.18) for z0 in (-1.75, -0.45)]), T)

    # Lamps: twin round headlamps and fog lamps (white), tail stacks (red, rig-driven), turn signals share the LED amber.
    lamps = [cylinder((s * x, y, front - 0.014), (s * x, y, front), r, r, 12) for s in (-1, 1) for x, y, r in ((0.78, 0.69, 0.085), (1.00, 0.69, 0.085), (0.92, 0.42, 0.05))]
    part("headlamp", c, *merge(*lamps), mats["bus_lamp"])
    part("tail_light", c, *merge(*[box(s * 1.08, s * 1.22, 0.78, 1.34, rear - 0.01, rear + 0.016) for s in (-1, 1)]), mats["bus_light"])
    signals = node("turn_signals", c)
    for s, side in ((-1, "l"), (1, "r")):
        part("turn_signal_" + side, c, *box(s * 1.08, s * 1.22, 1.36, 1.62, rear - 0.01, rear + 0.016), mats["bus_led"], signals)
    destination("destination_front", c, mats["bus_led"], (0, 2.73, front - 0.018), 0.30, True)
    destination("destination_rear", c, mats["bus_led"], (0, 2.64, rear + 0.020), 0.20, False)
    scale_body_width(c, WIDTH_SCALE)

    # Wheels: contract pivot > static axle offset out to the bus hub > spin node (tests/crimson-gt-model.test.js).
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        pivot = node(name, c, pos=(x, WHEEL_Y, z))
        axle = node(name + "_axle", c, pos=(side * HUB_X - x, HUB_Y - WHEEL_Y, AXLE_Z[name[6]] - z), parent=pivot)
        part(name + "_tire", c, *cylinder((-TYRE_W / 2, 0, 0), (TYRE_W / 2, 0, 0), TYRE_R, TYRE_R, 24), mats["bus_tire"], axle)
        spin = node(name + "_spin", c, parent=axle)
        out = side * TYRE_W / 2
        part(name + "_rim", c, *merge(cylinder((out - side * 0.05, 0, 0), (out + side * 0.004, 0, 0), 0.29, 0.27, 24),
                                      cylinder((out, 0, 0), (out + side * 0.03, 0, 0), 0.11, 0.09, 12)), mats["bus_rim"], spin)
        part(name + "_nuts", c, *merge(*[cylinder((out, 0.17 * math.cos(a), 0.17 * math.sin(a)), (out + side * 0.016, 0.17 * math.cos(a), 0.17 * math.sin(a)), 0.022, 0.022, 4)
                                         for a in [math.pi * 2 * i / 6 for i in range(6)]]), mats["bus_rim"], spin)

    # Contract rig nodes the bus has no part for yet: the rig binds them by name, so they exist and carry no mesh.
    wing = node("wing", c, pos=WING_POS)
    blade = node("wing_blade", c, pos=(0, 0, -HINGE), parent=wing)
    node("wing_tip_r", c, pos=(.80, 0, HINGE), parent=blade)
    node("wing_tip_l", c, pos=(-.80, 0, HINGE), parent=blade, scale=(-1, 1, 1))
    node("wing_rams", c, parent=wing)
    # Lift thrusters and fans at the contract lift ports (under the floor), rear nozzles under the rear bumper.
    fans = node("lift_fans", c)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        part("thruster_%02d_nozzle" % i, c, *cylinder((0, -.1, 0), (0, .1, 0), .15, .12, 10), mats["bus_nozzle"], node("thruster_%02d" % i, c, pos=(x, .3, z)))
        part("lift_fan_%02d_disc" % i, c, *cylinder((0, -.0125, 0), (0, .0125, 0), .11, .11, 12), mats["bus_fan"], node("lift_fan_%02d" % i, c, pos=(x, .19, z), parent=fans))
    for i, x in enumerate(REAR_PORT_X, 1):
        part("nozzle_rear_%02d_tube" % i, c, *cylinder((0, 0, -.05), (0, 0, .06), .06, .057, 12), mats["bus_nozzle"], node("nozzle_rear_%02d" % i, c, pos=(x, *NOZZLE)))
    return body


def measure(low, body):
    """bounds.json, in three.js car space: the collision hull is the body shell (mirrors and lamps stand off it)."""
    xs = [v.co.x for v in body.data.vertices]
    ys = [v.co.y for v in body.data.vertices]
    top = max((ob.matrix_world @ v.co).z for ob in low.all_objects if ob.type == "MESH" for v in ob.data.vertices)
    tyre = bpy.data.objects["wheel_fl_tire"]
    hub = {n: bpy.data.objects[n + "_spin"].matrix_world.translation for n in WHEELS}
    radius = max(math.hypot(v.co.y, v.co.z) for v in tyre.data.vertices)
    r4 = lambda v: round(v, 4)  # noqa: E731
    return {
        "id": "tokyo-bus", "units": "metres", "forward": "-Z", "up": "+Y",
        "length": r4(max(ys) - min(ys)), "width": r4(max(xs) - min(xs)), "height": r4(top),
        "wheelbase": r4(abs(hub["wheel_fl"].y - hub["wheel_rl"].y)), "wheelRadius": r4(radius),
        "front": r4(max(ys)), "rear": r4(-min(ys)),
        "frontAxleZ": r4(-hub["wheel_fl"].y), "rearAxleZ": r4(-hub["wheel_rl"].y), "track": r4(hub["wheel_fr"].x - hub["wheel_fl"].x),
        "tyreBottom": r4(hub["wheel_fl"].z - radius),
        "rearPortOffset": [0, r4(NOZZLE[0] - 0.64), r4(NOZZLE[1] - 2.39)],
        "destination": DESTINATION,
    }


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    low = bpy.data.collections.new("LOW")
    scene.collection.children.link(low)
    mats = make_materials(MATERIALS)
    body = build_bus(low, mats)

    meshes = [ob for ob in low.all_objects if ob.type == "MESH"]
    for mat in mats.values():
        mat.use_backface_culling = True   # exported single-sided: traffic draws front faces only
    for ob in meshes:
        bm = bmesh.new()                  # every shell faces outward, whatever winding its helper wrote
        bm.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.set_sharp_from_angle(angle=math.radians(40))   # flat panels stay flat under smooth shading
        ob.select_set(True)
    # One shared UV atlas across every shipping mesh, as the other cars have.
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.context.view_layer.update()
    tris = 0
    for ob in meshes:
        ob.data.calc_loop_triangles()
        tris += len(ob.data.loop_triangles)
    bounds = measure(low, body)
    with open(os.path.join(HERE, "bounds.json"), "w", encoding="utf-8") as out:
        json.dump(bounds, out, ensure_ascii=False, indent=2)
        out.write("\n")
    print("TOKYO_BUS_SUMMARY " + json.dumps({"objects": len(low.all_objects), "triangles": tris, **bounds}, ensure_ascii=False))
    # Datablocks only, uncompressed: save_as_mainfile would also store UI state, including the saving user's home directory.
    bpy.data.libraries.write(os.path.join(HERE, "tokyo-bus.blend"), {scene}, compress=False)


main()
