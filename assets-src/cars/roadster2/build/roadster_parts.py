"""Roadster 2 parts in three.js car space. Pivots, wing travel and ports are copied from the procedural car
(src/roadster-fidelity.js, src/roadster-rear-nozzles.js, src/effects.js) so the runtime rig and the Garage
framing see the same nodes. The body shape itself is roadster_body.py (it7, from the reference photos)."""
import json
import math
from pathlib import Path
import subprocess
import sys

import bmesh
import bpy

sys.path.append(str(Path(__file__).resolve().parents[2]))  # assets-src/cars, for every importer of this module
from door_kit import build_dihedral_door  # noqa: E402
from roadster_body import body_verts, canopy_verts, lower_skins, row_at, side_x
from roadster_geom import cylinder, extrude, loft, merge, node, part, weld_smooth
from roadster_photo_wheel import photo_static_wheel, photo_wheel_finishes
from roadster_photo_lighting import nose_drl, nose_slit_lips, rear_light_bar, tune_photo_lamp_materials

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
WELL_OUTER_X = 1.095
CREASE = math.radians(27)            # body dihedrals leave 25-30 deg empty: every crease is over the 30 deg bake bevel, every flank fold under 25


def surround_tubes(roof):
    """Dark roof-edge frame traced along the glass roof line (photos 05, 11: thin black edge to the glass)."""
    parts = []
    for side in (-1, 1):
        pts = [(side * rw, ry + .004, z) for rw, ry, z in roof]
        for a, b in zip(pts, pts[1:]):
            parts.append(cylinder(a, b, .014, .014, 6, cap=False))
    return merge(*parts)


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
            a = math.radians(-12 + 204 * k / 24)   # cover the arch above the tire
            dy, dz = math.sin(a), -math.cos(a)
            y, zz = WHEEL_Y + dy * ARCH_R, z + dz * ARCH_R
            out = min(WELL_OUTER_X, side_x(row_at(zz), y) - .028)   # stays inside the fender, which slopes in over the arch
            rings.append([(s * px, WHEEL_Y + dy * r, z + dz * r) for px, r in
                          ((WELL_X + .01, ARCH_R - .012), (out, ARCH_R - .012), (out, ARCH_R - .004), (WELL_X + .01, ARCH_R - .004))])
        parts.append(loft(rings, close=True))
    return merge(*parts)


def front_parts():
    """Photo 05: light blade under the hood lip, carbon fascia band, triangular lamps in dark pockets, splitter."""
    zf = -2.48
    fascia = extrude([(-.70, .30, zf + .002), (.70, .30, zf + .002), (.70, .495, zf + .002), (-.70, .495, zf + .002)], (0, 0, -.012))
    # Side profile (z, y): blade lip at the front bound -2.58, rising into the nose bottom.
    prof = [(-2.58, .16), (-2.30, .16), (-2.30, .29), (-2.47, .30), (-2.58, .19)]
    splitter = loft([[(x, y, z) for z, y in prof] for x in (-.98, .98)], close=True)
    return nose_drl(), merge(fascia, nose_slit_lips()), splitter


def add_photo_roof_frame(collection):
    """Fit the game rail to the editable canopy's glass, after UV packing."""
    glass = bpy.data.objects["glass_canopy"].data
    glass.calc_loop_triangles()
    canopy = {
        "verts": [(v.co.x, v.co.z, -v.co.y) for v in glass.vertices],
        "faces": [list(t.vertices) for t in glass.loop_triangles],
    }
    exporter = Path(__file__).resolve().parents[1] / "export-door-overlay.mjs"
    output = subprocess.run(
        ["node", str(exporter), "--canopy-frame"],
        input=json.dumps(canopy), text=True, stdout=subprocess.PIPE, check=True,
    )
    frame = json.loads(output.stdout)
    paint = bpy.data.objects["body"].data.materials[0]
    name = "Roadster painted canopy frame"
    for old_name in ("glass_surround", name):
        if old := bpy.data.objects.get(old_name):
            bpy.data.objects.remove(old, do_unlink=True)
    rail = part(name, collection, frame["verts"], frame["faces"], paint)
    weld_smooth(rail.data)


def add_photo_fender_trim(collection, mats):
    """Photo-matched side camera and red marker; these flat facets use untextured paint."""
    housing = [(1.194, .795, -.860), (1.180, .823, -.665), (1.180, .756, -.665), (1.190, .747, -.821)]
    insert = [(1.196, .792, -.849), (1.194, .798, -.799), (1.194, .767, -.799), (1.196, .761, -.825)]
    def paired(shape):
        verts = shape + [(-x, y, z) for x, y, z in shape]
        return verts, [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6)]
    return [
        part("front_fender_camera_housings", collection, *paired(housing), mats["roadster_fender_camera"]),
        part("front_fender_marker_inserts", collection, *paired(insert), mats["roadster_fender_marker"]),
    ]


ZR = 2.37                            # the body's tail face
WING_REST_DROP = .05                 # blade meshes sit this far under the wing pivot: stowed, it lies on the deck (y 1.02)
RECESS = (.875, .14, .715, 2.22)     # lower rear cell box cut into the tail: half-width, y bottom, y top, back wall z


def _xy_prism(poly, z0, z1):
    return extrude([(x, y, z0) for x, y in poly], (0, 0, z1 - z0))


def _mirror(poly):
    """Right-half outline (x >= 0, listed top to bottom) closed across the centreline."""
    return [(-x, y) for x, y in reversed(poly)] + list(poly)


def _yz_bar(profile, x0, x1):
    """A bar across the car whose side profile is [(y, z), ...]."""
    return loft([[(x, y, z) for y, z in profile] for x in (x0, x1)], close=True)


def cut_tail_recess(body, c, material):
    """The lower rear is a deep open cell box (photos 01, 06, 13), not a wall: cut it out of the body."""
    hx, y0, y1, zb = RECESS
    cutter = part("recess_cutter", c, *_xy_prism([(-hx, y0 - .2), (hx, y0 - .2), (hx, y1), (-hx, y1)], zb, ZR + .3), material)
    mod = body.modifiers.new("recess", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    with bpy.context.temp_override(object=body, active_object=body):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(mesh)


def plate_free_tail_panels():
    """Full shelf and painted scoop, with no separate plate geometry."""
    bar = _yz_bar([(.905, ZR - .01), (.905, ZR + .036), (.888, ZR + .044), (.862, ZR + .03), (.862, ZR - .01)], -.97, .97)
    # Lens pod: a stadium x +-.66, y .735-.850 with half-ellipse ends, standing .025 proud.
    yc, ry = .7925, .0575
    ends = [(.60 + .06 * math.cos(a), yc + ry * math.sin(a)) for a in [math.pi / 2 - math.pi * k / 8 for k in range(9)]]
    pod = _xy_prism(_mirror(ends), ZR - .005, ZR + .025)
    return merge(bar, pod)


def _lower_outlet_profile():
    import json
    from pathlib import Path
    return json.loads((Path(__file__).resolve().parents[1] / "lower-outlet-photo-profile.json").read_text())


def rear_parts():
    """Photos 01/02/04/06/13, top to bottom on the tail face:
    stowed wing blade = full-width ducktail (built with the wing) | recessed black light band, one thin red bar |
    white bar | clean white scoop with no plate | carbon shelf | carbon port bar carrying the four
    bronze nozzles | four deep jet outlet cells between carbon webs, over the diffuser floor | carbon corner pods whose top
    edge climbs diagonally to the white bar, a red marker on each side."""
    hx, y0, y1, zb = RECESS
    band = _xy_prism([(-.95, 1.022), (.95, 1.022), (.90, .905), (-.90, .905)], ZR - .002, ZR + .004)
    light = rear_light_bar()
    shelf = _xy_prism([(-.985, .727), (.985, .727), (.985, .712), (-.985, .712)], ZR - .06, ZR + .06)
    port_bar = _xy_prism([(-hx, y1), (hx, y1), (hx, .58), (-hx, .58)], zb, ZR + .03)
    # The straight-on road photo shows short channels above a raised trailing floor.
    floor_front, floor_rear, floor_skin = .235, .249, .02
    webs = [_yz_bar([(.58, zb), (.58, ZR + .03), (.34, ZR + .07),
                     (floor_rear, ZR + .07), (floor_front + .012, zb)], x - .015, x + .015)
            for x in (-hx + .015, -.43, 0, .43, hx - .015)]
    floor = extrude([(-.95, floor_front, 2.0), (.95, floor_front, 2.0),
                     (.95, floor_rear, ZR + .07), (-.95, floor_rear, ZR + .07)], (0, floor_skin, 0))
    back = _xy_prism([(-hx, y1), (hx, y1), (hx, y0), (-hx, y0)], zb - .01, zb + .004)
    cap = [(.86, .725), (.97, .862), (1.04, .86), (1.05, .65), (1.03, .40), (.95, .30), (.86, .30)]
    caps = merge(*[_xy_prism([(s * x, y) for x, y in (cap if s > 0 else cap[::-1])], ZR - .002, ZR + .004) for s in (-1, 1)])
    # Model-only detail: broad graphite shoulders ending in four small open dark lips.
    # The upper bronze trim and the separate lift rig retain their original meshes.
    profile = _lower_outlet_profile()
    n, rings = profile["segments"], profile["rings"]
    lower_outlets = []
    for x, y, z in profile["authored"]["centers"]:
        verts = [(x + rx * math.cos(2 * math.pi * k / n), y + dy + ry * math.sin(2 * math.pi * k / n), z + (profile["authored"]["baseOffset"] if r == 0 else dz))
                 for r, (rx, ry, dz, dy) in enumerate(rings) for k in range(n)]
        faces = [(r*n+k, r*n+(k+1)%n, (r+1)*n+(k+1)%n, (r+1)*n+k)
                 for r in range(len(rings)-1) for k in range(n)]
        lower_outlets.append((verts, faces))
    paint = plate_free_tail_panels()
    carbon = merge(shelf, port_bar, *webs, floor, caps, *lower_outlets)
    trim = merge(band, back)
    return paint, light, trim, carbon


def add_diffuser_gate(collection, material, animate=False):
    """Fixed frame with a window per lower mouth, plus a left and a right pair of shutter leaves.

    Opening: both pairs drop behind the frame, then slide apart sideways into it
    (src/roadster-diffuser-gate.js plays the same motion from the same profile).
    """
    outlets = _lower_outlet_profile()
    profile, fit = outlets["gate"], outlets["gate"]["authored"]
    depth, (half_w, half_h) = profile["thickness"], fit["window"]
    windows = [(x, y - fit["y"]) for x, y, _ in outlets["authored"]["centers"]]

    def box(x, y, w, h, z0, z1):
        return _xy_prism([(x - w, y - h), (x + w, y - h), (x + w, y + h), (x - w, y + h)], z0, z1)

    polygon = [(x * fit["halfWidth"], y * fit["height"], 0) for x, y in profile["outline"]]
    frame = part("diffuser_gate", collection, *extrude(polygon, (0, 0, depth)), material)
    cutter = part("gate_window_cutter", collection,
                  *merge(*[box(x, y, half_w, half_h, -depth, 2 * depth) for x, y in windows]), material)
    mod = frame.modifiers.new("windows", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    with bpy.context.temp_override(object=frame, active_object=frame):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(mesh)
    # Only the rear face is ever seen (the plate sits in the diffuser): drop the back and the
    # 13 mm walls, which keep the High GLB under its size cap.
    bm = bmesh.new()
    bm.from_mesh(frame.data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > -0.99], context="FACES")
    bm.to_mesh(frame.data)
    bm.free()

    # One flush panel per mouth (no hidden back or edges). The outlets are mirrored, so both
    # pairs are linked copies of the right pair's mesh, built about the pair's middle.
    right = [(x, y) for x, y in windows if x > 0]
    pair_x = sum(x for x, _ in right) / len(right)
    w, h = half_w - profile["gap"], half_h - profile["gap"]
    quads = [([(x - pair_x + dx, y + dy, depth) for dx, dy in ((-w, -h), (w, -h), (w, h), (-w, h))], [(0, 1, 2, 3)])
             for x, y in right]
    leaf_r = part("diffuser_gate_r", collection, *merge(*quads), material)
    bm = bmesh.new()
    bm.from_mesh(leaf_r.data)
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    # A lone face has no outside for recalc_face_normals to find: face the rear (three +z, Blender -y).
    if bm.faces[0].normal.y > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(leaf_r.data)
    bm.free()
    leaf_l = bpy.data.objects.new("diffuser_gate_l", leaf_r.data)
    collection.objects.link(leaf_l)
    leaves = [(leaf_l, -1), (leaf_r, 1)]
    rest = (0, -fit["z"], fit["y"])
    frame.location = rest
    for leaf, side in leaves:
        leaf.location = (side * pair_x, *rest[1:])
    for ob in (frame, leaf_r):
        for face in ob.data.polygons:
            face.use_smooth = False
    if animate:
        # Closed, drop behind the frame, slide apart, hold, slide back, rise flush.
        back, out = rest[1] + profile["recess"], fit["slide"]
        for leaf, side in leaves:
            x0 = side * pair_x
            for frame_no, x, y in ((1, x0, rest[1]), (12, x0, rest[1]), (17, x0, back), (28, x0 + side * out, back),
                                   (51, x0 + side * out, back), (64, x0, back), (70, x0, rest[1]), (76, x0, rest[1])):
                leaf.location = (x, y, rest[2])
                for index in (0, 1):
                    leaf.keyframe_insert(data_path="location", index=index, frame=frame_no, group="Rear diffuser gate")
            leaf.animation_data.action.name = f"Rear diffuser gate {'L' if side < 0 else 'R'} | Closed - Open - Closed"
    return frame


def painted_body(collection, material):
    body = part("body", collection, *body_verts(), material)
    cut_arches(body, collection, material)
    cut_tail_recess(body, collection, material)
    body.data.set_sharp_from_angle(angle=CREASE)
    return body


def build_car(c, mats):
    """c: the collection that holds every shipping object. Returns the list of created objects."""
    tune_photo_lamp_materials(mats)
    P, G = mats["roadster_paint"], mats
    made = []

    made.append(painted_body(c, P))
    glass, roof = canopy_verts()
    made.append(part("glass_canopy", c, *glass, G["roadster_glass"]))
    made.append(part("glass_surround", c, *surround_tubes(roof), G["roadster_trim"]))
    made.append(part("wheel_wells", c, *wheel_wells(), G["roadster_trim"]))
    # Dihedral door hardware (assets-src/cars/door_kit.py): bracket, leaf, link arm, gas strut, jambs and seals.
    fit = json.loads((Path(__file__).resolve().parents[1] / "door-fit.json").read_text())
    build_dihedral_door(c, fit, lambda y, z: side_x(row_at(z), y), G["roadster_trim"], part, node)

    # Wheels: static tyre and rim barrel on the pivot, the aero spin node carries inset, spokes and hub.
    finish_meshes = {}
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        pivot = node(name, c, pos=(x, WHEEL_Y, z))
        photo_static_wheel(c, name, G, finish_meshes, parent=pivot)
        spin = node(name + "_spin", c, parent=pivot)
        photo_wheel_finishes(c, name, side, finish_meshes, parent=spin)
        made.append(pivot)

    # Active wing: wing > wing_blade > (aerofoil, wing_tip_r, wing_tip_l); wing > wing_rams, swan necks.
    wing = node("wing", c, pos=WING_POS)
    blade = node("wing_blade", c, pos=(0, 0, -HINGE), parent=wing)
    # Photo 01: stowed, the blade and its tips are the deck's full-width ducktail, .05 m past the tail face.
    d = -WING_REST_DROP
    main = [(-.80, d, 0.0), (.80, d, 0.0), (.80, d, .37), (-.80, d, .37)]
    part("wing_aerofoil", c, *extrude(main, (0, .04, 0)), P, blade)
    tip = [(0, d, .17), (.20, d, .17), (.20, d, -.12), (0, d, -.20)]
    tip_geo = extrude(tip, (0, .04, 0))
    part("wing_tip_r_mesh", c, *tip_geo, P, node("wing_tip_r", c, pos=(.80, 0, HINGE), parent=blade))
    # Mirrored tip: node scale x = -1, exactly like the procedural tip (the rig copies this scale).
    part("wing_tip_l_mesh", c, *tip_geo, P, node("wing_tip_l", c, pos=(-.80, 0, HINGE), parent=blade, scale=(-1, 1, 1)))
    swan = []
    for side in (-1, 1):
        pts = [(side * x, y - WING_REST_DROP, z) for x, y, z in [(.42, 0, -.18), (.42, -.06, -.12), (.42, -.16, -.14), (.42, -.25, -.18)]]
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
    tail_paint, light, tail_trim, diffuser = rear_parts()
    made.append(part("tail_panels", c, *tail_paint, P))
    made.append(part("diffuser", c, *diffuser, G["roadster_carbon"]))
    made.append(part("headlamp", c, *lamps, G["roadster_lamp"]))
    made.append(part("tail_light", c, *light, G["roadster_light"]))
    made.append(part("lamp_pockets", c, *merge(pockets, tail_trim), G["roadster_trim"]))
    made.append(part("wing_bay", c, *extrude([(-.61, 1.021, 2.05), (.61, 1.021, 2.05), (.61, 1.021, 2.36), (-.61, 1.021, 2.36)], (0, .006, 0)), G["roadster_trim"]))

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
