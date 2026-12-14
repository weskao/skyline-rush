"""Tokyo taxi parts and rig nodes in three.js car space. Rig pivots (wheels, wing, lift ports, rear ports) are the
Roadster's contract numbers, imported, never retyped, so src/garage-model-rig.ts can bind the taxi when it becomes a
player car. Departures, as on the Crimson GT: each wheel hangs on a static `<wheel>_axle` offset (the taxi's track
and tyre are smaller than the contract pivots), the wing blade stows inside the trunk lid, and the rear nozzles sit
under the rear bumper by one rigid offset from REAR_PORTS. Static parts are merged per material: one draw each."""
import math

import bpy

from roadster_geom import cylinder, extrude, loft, merge, node, part, scale_body_width
from roadster_parts import (HINGE, LIFT_PORTS, RAM_BASE_Y, RAM_BASE_Z, REAR_PORT_X, WHEEL_Y, WHEELS, WING_POS,
                            ram_rest_pose)
from gt_parts import lathe, revolve, tube
from taxi_body import (ARCH_R, ARCH_Z, HALF_W, HUB_X, HUB_Y, TYRE_HW, TYRE_R, WELL_X, Z_BODY0, Z_BODY1, Z_NOSE, Z_TAIL,
                       body_verts, bottom_y, glass_verts, greenhouse_verts, half_w, side_point, top_y, window_outline)

SEG = 28
WIDTH_SCALE = 1.695 / (2 * HALF_W)   # Toyota Crown Comfort body width, excluding mirrors
NOZZLE_Y, NOZZLE_Z = .30, 2.50       # under the rear bumper (rear.png exhaust height); contract ports y .64, z 2.39
WING_STOW = (0, -.22, -.10)          # blade hinge line at (0, .86, 1.95): inside the trunk lid until FLY raises it
CHORD = .34
FAN_X = .48                          # lift fans inboard of the narrow-track tyres (contract ports sit in the tyres)


def box(x0, x1, y0, y1, z0, z1):
    return extrude([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, z1 - z0))


def mirror_x(geom):
    v, f = geom
    return [(-x, y, z) for x, y, z in v], [tuple(reversed(face)) for face in f]


def both(geom):
    return merge(geom, mirror_x(geom))


def bumper(hw, rows, zb, inset):
    """Bumper: chamfered plan corners (front.png, top.png) lofted through (height, face z) rows, so the side profile
    follows left_matte.png: tucked under, proudest at the chrome bar."""
    def ring(y, zo):
        zi = zo + inset if zo < zb else zo - inset
        return [(x, y, z) for x, z in [(-hw + inset, zo), (hw - inset, zo), (hw, zi), (hw, zb), (-hw, zb), (-hw, zi)]]
    return loft([ring(y, zo) for y, zo in rows], close=True)


def wheel_parts(side):
    """Tyre and steel rim (static), silver hubcap with eight dark vents (spin set): left.png, front-left three-quarter."""
    tire = revolve([(-TYRE_HW, .20), (-TYRE_HW, .27), (-.084, .298), (-.06, TYRE_R), (.06, TYRE_R), (.084, .298),
                    (TYRE_HW, .27), (TYRE_HW, .20)], SEG)
    rim = lathe([(side * a, r) for a, r in [(-.09, .205), (.085, .205), (.085, .19), (.05, .18)]], SEG)
    cap = lathe([(side * a, r) for a, r in [(.05, .182), (.082, .178), (.094, .15), (.10, .06), (.104, .0)]], SEG)
    vents = merge(*[cylinder((side * .094, .118 * math.cos(a), .118 * math.sin(a)), (side * .1, .118 * math.cos(a), .118 * math.sin(a)),
                             .022, .022, 8) for a in (2 * math.pi * i / 8 for i in range(8))])
    return tire, rim, cap, vents


def nose_and_tail():
    """(chrome, trim, lamp, light, amber) geometry on the bumpers and the nose/tail faces."""
    nose, tail = Z_BODY0 - .004, Z_BODY1 + .004
    chrome, trim, lamp, light, amber = [], [], [], [], []
    # Grille (front.png): chrome frame and slats over a dark back, between the headlamps.
    trim.append(box(-.36, .36, .50, .75, nose - .01, nose + .02))
    chrome.append(tube([(-.37, .495, nose - .015), (.37, .495, nose - .015), (.37, .755, nose - .015), (-.37, .755, nose - .015),
                        (-.37, .495, nose - .015)], .012))
    chrome.append(merge(*[box(-.35, .35, y, y + .012, nose - .03, nose - .01) for y in (.53, .57, .61, .65, .69, .72)]))
    chrome.append(box(-.035, .035, .60, .66, nose - .04, nose - .03))                       # emblem (inferred plain)
    # Headlamps (front.png: square lamp blocks 0.42-0.76 either side), chrome bezels, amber corners wrapping the flank.
    lamp.append(both(box(.41, .74, .54, .73, nose - .012, nose + .02)))
    chrome.append(both(tube([(.40, .53, nose - .016), (.75, .53, nose - .016), (.75, .74, nose - .016), (.40, .74, nose - .016),
                             (.40, .53, nose - .016)], .008)))
    amber.append(both(box(.755, .80, .55, .72, nose - .012, nose + .05)))
    # Front bumper (left_matte.png 0.20-0.46 m at the nose), turn signals and plate (front.png).
    trim.append(bumper(.925, [(.20, -2.11), (.27, -2.135), (.34, -2.18), (.40, Z_NOSE), (.50, -2.18)], Z_BODY0 + .19, .09))
    chrome.append(box(-.89, .89, .40, .425, Z_NOSE - .006, Z_NOSE + .02))
    amber.append(both(box(.56, .72, .31, .36, -2.185, -2.16)))
    trim.append(box(-.19, .19, .21, .34, -2.17, -2.12))   # plate on the tucked face
    # Rear (rear.png): tail lamp clusters 0.62-0.87 m, red over a clear reverse strip and an amber outer corner.
    light.append(both(box(.40, .875, .745, .87, tail - .02, tail + .012)))
    lamp.append(both(box(.40, .64, .62, .745, tail - .02, tail + .012)))
    amber.append(both(box(.64, .875, .62, .745, tail - .02, tail + .012)))
    chrome.append(box(-.38, .38, .845, .865, tail - .01, tail + .016))                   # trunk garnish strip
    trim.append(box(-.20, .20, .63, .80, tail - .01, tail + .014))                         # plate
    chrome.append(tube([(-.21, .62, tail + .016), (.21, .62, tail + .016), (.21, .81, tail + .016), (-.21, .81, tail + .016),
                        (-.21, .62, tail + .016)], .006))
    trim.append(bumper(.925, [(.22, 2.40), (.28, 2.47), (.38, 2.535), (.48, Z_TAIL), (.56, 2.53)], Z_BODY1 - .17, .09))                 # rear bumper (left_matte.png 0.22)
    chrome.append(box(-.89, .89, .50, .525, Z_TAIL - .02, Z_TAIL + .006))
    trim.append(cylinder((.55, .20, 2.28), (.55, .20, 2.43), .032, .032, 10))   # exhaust tucked under the bumper (rear.png)
    return tuple(merge(*g) for g in (chrome, trim, lamp, light, amber))


def side_dressing():
    """(chrome, trim, amber): window surrounds, belt and rubbing strips, door handles, fender mirrors, side markers."""
    chrome, trim, amber = [], [], []
    for side in (-1, 1):
        for outline in window_outline(side):
            chrome.append(tube(outline, .0065, 5))
        belt = [side_point(z, .0, side, .006) for z in (-.84, -.4, .2, .8, 1.4, 1.74)]
        chrome.append(tube(belt, .007, 5))
        rail = [side_point(z, 1.0, side, .006) for z in (-.55, -.3, .2, .7, 1.15, 1.30)]
        chrome.append(tube(rail, .006, 5))
        # Door shut lines (left.png: front door -.86 .. .20, rear door .20 .. 1.24 down to the arch), laid on the flank
        # section's own points (3d-asset-pipeline rule 26), never a straight box across the curve.
        for z, low in ((-.86, None), (.20, None), (1.24, .64)):
            w, top, bot = half_w(z) + .002, top_y(z), bottom_y(z)
            pts = [(w - .015, bot + .05), (w, bot + .15)] if low is None else [(w, low)]
            pts += [(w, top - .13), (w - .006, top - .05), (w - .03, top - .012)]
            trim.append(tube([(side * x, y, z) for x, y in pts], .0035, 4))
        # Rubbing strip low on the doors (left.png 0.48 m, z -.83 .. 1.05).
        chrome.append(tube([(side * (half_w(z) + .006), .48, z) for z in (-.86, 0.0, 1.05)], .009, 6))
        for z in (.02, 1.10):                                                            # door handles (left.png)
            chrome.append(box(side * .917, side * .935, .765, .79, z - .055, z + .055))   # normals are recomputed
        # Fender mirror (front.png, left_matte.png head top 1.10 m): chrome stalk from the wing top, dark head facing back.
        zm, mx, my = -1.65, .03, .02
        base = (side * .76, top_y(zm) - .01, zm)
        chrome.append(cylinder(base, (side * (.86 + mx), .985 + my, zm + .01), .011, .009, 6))
        trim.append(extrude([(side * (.84 + mx), .955 + my, zm - .03), (side * (.93 + mx), .955 + my, zm - .02),
                             (side * (.935 + mx), 1.08 + my, zm - .02), (side * (.845 + mx), 1.09 + my, zm - .03)], (0, 0, .055)))
        chrome.append(extrude([(side * (.845 + mx), .96 + my, zm + .025), (side * (.93 + mx), .96 + my, zm + .035),
                               (side * (.934 + mx), 1.075 + my, zm + .035), (side * (.849 + mx), 1.085 + my, zm + .025)],
                              (0, 0, .004)))
        amber.append(box(side * .916, side * .922, .50, .54, -.99, -.93))                # side marker (left.png)
    return tuple(merge(*g) for g in (chrome, trim, amber))


def roof_sign():
    """(sign, base): the lit andon on the roof (left.png 0.39 m long at z .12-.51, front.png 0.42 m wide, 0.16 m tall;
    top.png draws it narrower and longer: the two orthographic views win)."""
    y0, y1 = 1.485, 1.645
    lower = [(-.21, .13), (.21, .13), (.21, .51), (-.21, .51)]
    upper = [(-.18, .16), (.18, .16), (.18, .48), (-.18, .48)]
    sign = loft([[(x, y0 + .02, z) for x, z in lower], [(x, y1 - .03, z) for x, z in lower], [(x, y1, z) for x, z in upper]], close=True)
    base = box(-.22, .22, y0 - .02, y0 + .02, .12, .52)
    return sign, base


def cut_arches(body, c, material):
    """Boolean the four wheel arches out of the smooth lofted body (rule 25): one cylinder per wheel from the well
    wall out past the flank, so each lip is one clean circle."""
    cutters = merge(*[cylinder((s * WELL_X, HUB_Y, zc), (s * 1.3, HUB_Y, zc), ARCH_R, ARCH_R, 64)
                      for zc in ARCH_Z for s in (-1, 1)])
    cutter = part("arch_cutter", c, *cutters, material)
    mod = body.modifiers.new("arches", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    with bpy.context.temp_override(object=body, active_object=body):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(mesh)


def join_into(target, other):
    with bpy.context.temp_override(active_object=target, selected_editable_objects=[target, other]):
        bpy.ops.object.join()


def build_car(c, mats):
    """c: the collection that holds every shipping object."""
    M = mats
    P = M["taxi_paint"]
    body = part("body", c, *body_verts(), P)
    cut_arches(body, c, P)
    join_into(body, part("greenhouse", c, *greenhouse_verts(), P))   # `body` stays one mesh, one material (rig)
    body.data.set_sharp_from_angle(angle=math.radians(50))

    chrome_a, trim_a, lamp, light, amber_a = nose_and_tail()
    chrome_b, trim_b, amber_b = side_dressing()
    sign, sign_base = roof_sign()
    part("glass", c, *glass_verts(), M["taxi_glass"])
    part("chrome", c, *merge(chrome_a, chrome_b), M["taxi_chrome"])
    part("trim", c, *merge(trim_a, trim_b, sign_base), M["taxi_trim"])
    part("headlamp", c, *lamp, M["taxi_lamp"])
    part("tail_light", c, *light, M["taxi_light"])
    part("signal", c, *merge(amber_a, amber_b), M["taxi_amber"])
    part("roof_sign", c, *sign, M["taxi_sign"])
    scale_body_width(c, WIDTH_SCALE)

    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        pivot = node(name, c, pos=(x, WHEEL_Y, z))
        # Move the hub with the body while leaving tyre width and the rig pivot intact.
        axle = node(name + "_axle", c, pos=(side * HUB_X * WIDTH_SCALE - x, HUB_Y - WHEEL_Y, 0), parent=pivot)
        tire, rim, cap, vents = wheel_parts(side)
        part(name + "_tire", c, *tire, M["taxi_tire"], axle)
        part(name + "_rim", c, *rim, M["taxi_rim"], axle)
        spin = node(name + "_spin", c, parent=axle)
        part(name + "_cap", c, *cap, M["taxi_rim"], spin)
        part(name + "_vents", c, *vents, M["taxi_trim"], spin)

    # Hidden active wing: `wing` is the contract pivot the rig raises; `wing_stow` puts the hinge line inside the
    # trunk lid, so a taxi on the road shows no wing at all and FLY lifts the blade out of the deck.
    wing = node("wing", c, pos=WING_POS)
    stow = node("wing_stow", c, pos=WING_STOW, parent=wing)
    blade = node("wing_blade", c, pos=(0, 0, -HINGE), parent=stow)
    section = [(0, -.028), (.12 * CHORD, -.012), (.5 * CHORD, -.006), (CHORD, -.020), (CHORD, -.028),
               (.5 * CHORD, -.042), (.12 * CHORD, -.042)]                                     # (z, y)
    plates = merge(*[box(s * .80 - .008, s * .80 + .008, -.05, .09, -.02, CHORD + .02) for s in (-1, 1)])
    part("wing_aerofoil", c, *merge(extrude([(-.80, y, z) for z, y in section], (1.60, 0, 0)), plates), P, blade)
    node("wing_tip_r", c, pos=(.80, 0, HINGE), parent=blade)
    node("wing_tip_l", c, pos=(-.80, 0, HINGE), parent=blade, scale=(-1, 1, 1))
    rot, sy = ram_rest_pose()
    node("wing_rams", c, pos=(0, RAM_BASE_Y, RAM_BASE_Z), parent=wing, scale=(1, sy, 1), rot_x=rot)

    # Lift thrusters: empty pivots at the contract ports (the taxi has no visible thruster hardware).
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        node("thruster_%02d" % i, c, pos=(x, .3, z))
    fans = node("lift_fans", c)
    for i, (x, z) in enumerate(LIFT_PORTS, 1):
        pivot = node("lift_fan_%02d" % i, c, pos=(math.copysign(FAN_X, x), .15, z), parent=fans)
        part("lift_fan_%02d_disc" % i, c, *cylinder((0, -.0125, 0), (0, .0125, 0), .11, .11, 12), M["taxi_rim"], pivot)
    for i, x in enumerate(REAR_PORT_X, 1):
        node("nozzle_rear_%02d" % i, c, pos=(x, NOZZLE_Y, NOZZLE_Z))
