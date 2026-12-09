"""Roadster 2 parts in three.js car space. Pivots, wing travel and ports are copied from the procedural car
(src/roadster-fidelity.js, src/roadster-rear-nozzles.js, src/effects.js) so the runtime rig and the Garage
framing see the same nodes. The body shape itself is roadster_body.py (it7, from the reference photos)."""
import math

import bpy

from roadster_body import body_verts, canopy_verts, lower_skins, row_at, side_x
from roadster_geom import cylinder, extrude, loft, merge, node, part

# Lift ports (x, z) and rear ports (x) exactly as src/effects.js defines them.
LIFT_PORTS = [(-0.79, -1.3), (-0.79, 1.45), (0.79, -1.3), (0.79, 1.45)]
REAR_PORT_X = [-0.62, -0.22, 0.22, 0.62]  # REAR_PORTS in src/aero-vfx.js, y 0.64, z 2.39
WHEELS = {"wheel_fl": (-1.05, -1.35), "wheel_fr": (1.05, -1.35), "wheel_rl": (-1.05, 1.42), "wheel_rr": (1.05, 1.42)}
WHEEL_Y = 0.46
WING_POS = (0.0, 1.08, 2.25)
HINGE = 0.20
TILT = math.radians(35)
RAISE, RAISE_TILT = 0.16, math.radians(12)
RAM_BASE_Y, RAM_BASE_Z = -0.08, 0.05
RAM_TOP_Y, RAM_TOP_Z = -0.012, 0.26
ARCH_R = .49                         # tyre .44 plus a 5 cm lip gap (photo 14)
WELL_X = .80                         # wheel-well inner wall, inside the tyre inner face (.915)
CREASE = math.radians(27)            # body dihedrals leave 25-30 deg empty: every crease is over the 30 deg bake bevel, every flank fold under 25


def surround_tubes(roof):
    """Dark roof-edge frame traced along the glass roof line (photos 05, 11: thin black edge to the glass)."""
    parts = []
    for side in (-1, 1):
        pts = [(side * rw, ry + .004, z) for rw, ry, z in roof]
        for a, b in zip(pts, pts[1:]):
            parts.append(cylinder(a, b, .014, .014, 6, cap=False))
    return merge(*parts)


def wheel_rest_spin_parts(side):
    """Photos 03/15: a pale aero disc behind six black swept spokes, dark centre cap."""
    inset = cylinder((side * .151 - .0085, 0, 0), (side * .151 + .0085, 0, 0), .327, .327, 40)
    hub = cylinder((side * .18 - .0135, 0, 0), (side * .18 + .0135, 0, 0), .06, .06, 24)
    spokes = []
    for i in range(6):
        a = math.pi * 2 * i / 6 + .10

        def point(radius, offset):
            ang = a + offset
            return (side * .172 - .006, radius * math.cos(ang), radius * math.sin(ang))
        corners = [point(.055, -.38), point(.20, -.16), point(.325, -.02), point(.325, .22), point(.20, .14), point(.055, .38)]
        spokes.append(extrude(corners, (side * .014, 0, 0)))
    return inset, hub, merge(*spokes)


def ram_rest_pose():
    """Rest rotation.x and scale.y of the rams node (roadster-fidelity poseRoadsterWing at tilt=0, raise=0)."""
    dy = RAM_TOP_Y - RAM_BASE_Y
    dz = RAM_TOP_Z - HINGE - RAM_BASE_Z
    return math.atan2(dz, dy), math.hypot(dy, dz)


def cut_arches(body, c, material):
    """Boolean the four wheel arches out of the lofted body (pipeline rule 25: loft first, then cut)."""
    cutters = merge(*[cylinder((s * WELL_X, WHEEL_Y, z), (s * 1.5, WHEEL_Y, z), ARCH_R, ARCH_R, 64)
                      for _n, (x, z) in WHEELS.items() for s in ((-1,) if x < 0 else (1,))])
    cutter = part("arch_cutter", c, *cutters, material)
    mod = body.modifiers.new("arches", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    with bpy.context.temp_override(object=body, active_object=body):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(mesh)


def wheel_wells():
    """Dark liners just inside each arch wall (upper three quarters), so the cut never shows paint inside."""
    parts = []
    for _n, (x, z) in WHEELS.items():
        s = -1 if x < 0 else 1
        rings = []
        for k in range(25):
            a = math.radians(-60 + 300 * k / 24)   # from behind-low, over the top, to ahead-low
            dy, dz = math.sin(a), -math.cos(a)
            y, zz = WHEEL_Y + dy * ARCH_R, z + dz * ARCH_R
            out = min(1.17, side_x(row_at(zz), y) - .012)   # stays inside the fender, which slopes in over the arch
            rings.append([(s * px, WHEEL_Y + dy * r, z + dz * r) for px, r in
                          ((WELL_X + .01, ARCH_R - .012), (out, ARCH_R - .012), (out, ARCH_R - .004), (WELL_X + .01, ARCH_R - .004))])
        parts.append(loft(rings, close=True))
    return merge(*parts)


def front_parts():
    """Photo 05: light blade under the hood lip, carbon fascia band, triangular lamps in dark pockets, splitter."""
    zf = -2.48
    tri = [(.57, .600), (.79, .600), (.66, .505)]
    lamps = merge(*[extrude([(s * x, y, zf - .004) for x, y in (tri if s > 0 else tri[::-1])], (0, 0, -.012)) for s in (-1, 1)])
    blade = extrude([(-.70, .500, zf - .004), (.70, .500, zf - .004), (.70, .528, zf - .004), (-.70, .528, zf - .004)], (0, 0, -.016))
    big = [(.54, .615), (.82, .615), (.665, .485)]
    pockets = merge(*[extrude([(s * x, y, zf + .002) for x, y in (big if s > 0 else big[::-1])], (0, 0, -.006)) for s in (-1, 1)])
    fascia = extrude([(-.70, .30, zf + .002), (.70, .30, zf + .002), (.70, .495, zf + .002), (-.70, .495, zf + .002)], (0, 0, -.012))
    # Side profile (z, y): blade lip at the front bound -2.58, rising into the nose bottom.
    prof = [(-2.58, .16), (-2.30, .16), (-2.30, .29), (-2.47, .30), (-2.58, .19)]
    splitter = loft([[(x, y, z) for z, y in prof] for x in (-.98, .98)], close=True)
    return merge(lamps, blade), merge(pockets, fascia), splitter


def rear_parts():
    """Photos 01/02/06: a ducktail lip over a black slot carrying one thin full-width red bar, a white sculpted
    plate panel, then a full-width black lower box (nozzles in its top) over vertical diffuser strakes."""
    zr = 2.37
    lip = extrude([(-1.0, .975, zr - .08), (1.0, .975, zr - .08), (1.0, .975, zr + .06), (-1.0, .975, zr + .06)], (0, .02, 0))
    light = extrude([(-.97, .918, zr + .004), (.97, .918, zr + .004), (.97, .934, zr + .004), (-.97, .934, zr + .004)], (0, 0, .012))
    slot = extrude([(-1.01, .885, zr), (1.01, .885, zr), (1.01, .975, zr), (-1.01, .975, zr)], (0, 0, .008))
    plate = [(-.64, .76), (-.56, .725), (.56, .725), (.64, .76), (.58, .855), (-.58, .855)]
    panel = extrude([(x, y, zr) for x, y in plate], (0, 0, .008))
    box = extrude([(-1.02, .14, zr - .06), (1.02, .14, zr - .06), (1.02, .715, zr - .06), (-1.02, .715, zr - .06)], (0, 0, .07))
    deck = extrude([(-.95, .12, 2.12), (.95, .12, 2.12), (.95, .14, 2.44), (-.95, .14, 2.44)], (0, .02, 0))
    fins = [extrude([(x - .012, .14, 2.22), (x + .012, .14, 2.22), (x + .012, .14, 2.44), (x - .012, .14, 2.44)], (0, .15, 0))
            for x in (-.82, -.42, 0, .42, .82)]
    return merge(lip, panel), light, slot, merge(box, deck, *fins)


def build_car(c, mats):
    """c: the collection that holds every shipping object. Returns the list of created objects."""
    P, G = mats["roadster_paint"], mats
    made = []

    body = part("body", c, *body_verts(), P)
    cut_arches(body, c, P)
    body.data.set_sharp_from_angle(angle=CREASE)
    made.append(body)
    glass, roof = canopy_verts()
    made.append(part("glass_canopy", c, *glass, G["roadster_glass"]))
    made.append(part("glass_surround", c, *surround_tubes(roof), G["roadster_trim"]))
    made.append(part("wheel_wells", c, *wheel_wells(), G["roadster_trim"]))

    # Wheels: static tyre and rim barrel on the pivot, the aero spin node carries inset, spokes and hub.
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        pivot = node(name, c, pos=(x, WHEEL_Y, z))
        part(name + "_tire", c, *cylinder((-.135, 0, 0), (.135, 0, 0), .44, .44, 40), G["roadster_tire"], pivot)
        part(name + "_barrel", c, *cylinder((-.1425, 0, 0), (.1425, 0, 0), .32, .32, 32), G["roadster_rim"], pivot)
        spin = node(name + "_spin", c, parent=pivot)
        inset, hub, spokes = wheel_rest_spin_parts(side)
        part(name + "_inset", c, *inset, G["roadster_rim"], spin)
        part(name + "_blades", c, *spokes, G["roadster_carbon"], spin)
        part(name + "_hub", c, *hub, G["roadster_trim"], spin)
        made.append(pivot)

    # Active wing: wing > wing_blade > (aerofoil, wing_tip_r, wing_tip_l); wing > wing_rams, swan necks.
    wing = node("wing", c, pos=WING_POS)
    blade = node("wing_blade", c, pos=(0, 0, -HINGE), parent=wing)
    main = [(-.80, 0, 0.0), (.80, 0, 0.0), (.80, 0, .42), (-.80, 0, .42)]
    part("wing_aerofoil", c, *extrude(main, (0, .04, 0)), P, blade)
    tip = [(0, 0, .22), (.30, 0, .20), (.30, 0, -.06), (0, 0, -.20)]
    tip_geo = extrude(tip, (0, .04, 0))
    part("wing_tip_r_mesh", c, *tip_geo, P, node("wing_tip_r", c, pos=(.80, 0, HINGE), parent=blade))
    # Mirrored tip: node scale x = -1, exactly like the procedural tip (the rig copies this scale).
    part("wing_tip_l_mesh", c, *tip_geo, P, node("wing_tip_l", c, pos=(-.80, 0, HINGE), parent=blade, scale=(-1, 1, 1)))
    swan = []
    for side in (-1, 1):
        pts = [(side * x, y, z) for x, y, z in [(.42, 0, -.18), (.42, -.06, -.12), (.42, -.16, -.14), (.42, -.30, -.18)]]
        for a, b in zip(pts, pts[1:]):
            swan.append(cylinder(a, b, .022, .022, 6, cap=False))
    part("wing_swan_necks", c, *merge(*swan), G["roadster_carbon"], wing)
    rot, sy = ram_rest_pose()
    rams = node("wing_rams", c, pos=(0, RAM_BASE_Y, RAM_BASE_Z), parent=wing, scale=(1, sy, 1), rot_x=rot)
    rods = merge(cylinder((-.30, 0, 0), (-.30, 1, 0), .013, .013, 6), cylinder((.30, 0, 0), (.30, 1, 0), .013, .013, 6))
    part("wing_rams_mesh", c, *rods, G["roadster_carbon"], rams)
    made.append(wing)

    # Black lower skins (sill, front and rear corners) laid on the body's own stations (pipeline rule 26).
    for side in (-1, 1):
        made.append(part("rocker_" + ("l" if side < 0 else "r"), c, *lower_skins(side), G["roadster_carbon"]))
    lamps, pockets, splitter = front_parts()
    made.append(part("splitter", c, *splitter, G["roadster_carbon"]))
    tail_paint, light, band, diffuser = rear_parts()
    made.append(part("tail_panels", c, *tail_paint, P))
    made.append(part("diffuser", c, *diffuser, G["roadster_carbon"]))
    made.append(part("headlamp", c, *lamps, G["roadster_lamp"]))
    made.append(part("tail_light", c, *light, G["roadster_light"]))
    made.append(part("lamp_pockets", c, *merge(pockets, band), G["roadster_trim"]))
    made.append(part("wing_bay", c, *extrude([(-.61, .955, 2.20), (.61, .955, 2.20), (.61, .955, 2.37), (-.61, .955, 2.37)], (0, .04, 0)), G["roadster_trim"]))

    # Lift thrusters: frustum, top radius .18 / bottom .22, height .2, centred at y .3 (effects.js LIFT_PORTS).
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        pivot = node("thruster_%02d" % i, c, pos=(x, .3, z))
        made.append(part("thruster_%02d_nozzle" % i, c, *cylinder((0, -.1, 0), (0, .1, 0), .22, .18, 10), G["roadster_nozzle"], pivot))
        made.append(pivot)
    # Lift fans (Task 4b): the procedural car's flight fans (car-model.js makeCar `jets`): a disc of radius .13 and
    # height .025, 12 sides, centred at y .19 under each lift port. lift_fans is the pivot partner of the procedural
    # `jets` group, so the rig shows the fans only while the car thrusts.
    fans = node("lift_fans", c)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        pivot = node("lift_fan_%02d" % i, c, pos=(x, .19, z), parent=fans)
        made.append(part("lift_fan_%02d_disc" % i, c, *cylinder((0, -.0125, 0), (0, .0125, 0), .13, .13, 12), G["roadster_fan"], pivot))
    made.append(fans)
    # Rear nozzles at the REAR_PORTS: satin bronze lip tube (roadster-rear-nozzles.js, radii simplified).
    for i, x in enumerate(REAR_PORT_X, 1):
        pivot = node("nozzle_rear_%02d" % i, c, pos=(x, .64, 2.39))
        tube = part("nozzle_rear_%02d_tube" % i, c, *cylinder((0, 0, -.03), (0, 0, .07), .06, .057, 16), G["roadster_nozzle"], pivot)
        tube.data.set_sharp_from_angle(angle=math.radians(60))   # a ring with a flat lip, not a smoothed dome
        made.append(tube)
        made.append(part("nozzle_rear_%02d_core" % i, c, *cylinder((0, 0, .066), (0, 0, .074), .043, .043, 16), G["roadster_trim"], pivot))
        made.append(pivot)
    return made
