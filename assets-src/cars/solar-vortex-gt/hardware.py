"""Solar Vortex GT door hardware and wheels. Body dimensions are in metres in the game frame."""
import json
import math
import sys
from pathlib import Path

import bmesh
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE.parent / "roadster2/build"), str(HERE.parent / "crimson-gt/build")]

import cockpit
import tread
from door_kit import build_dihedral_door, front_z, rear_z
from gt_parts import lathe, revolve
from roadster_geom import cylinder, loft, merge, node, part
from roadster_materials import make_materials
from roadster_parts import WHEELS, WHEEL_Y

FIT = json.loads((HERE / "door-fit.json").read_text())


def fork(side, angle):
    """A continuous Y with a recessed root, radiused crotch and two fine rolled edges."""
    # Station, face depth, inner and outer edges across one half of the spoke, in metres.
    profile = ((.054, .087, 0, .034), (.096, .092, 0, .026), (.133, .105, 0, .030),
               (.139, .108, .013, .032), (.156, .115, .024, .039),
               (.203, .127, .045, .057), (.254, .133, .065, .074), (.286, .13, .077, .087))
    c, s = math.cos(angle), math.sin(angle)
    verts, faces = [], []
    for sign in (-1, 1):
        rings = []
        for r, x, inner, outer in profile:
            bevel = .0025 if inner else 0
            section = ((inner, -.015), (inner, -bevel), (inner + bevel, 0),
                       (outer - .0025, 0), (outer, -.003), (outer, -.015))
            rings.append([(side * (x + dx), r * c - sign * w * s, r * s + sign * w * c)
                          for w, dx in section])
        points, panels = loft(rings, True)
        # The halves share the centreline until the fork opens. Omit the internal wall.
        faces.extend(tuple(len(verts) + i for i in panel) for panel in panels
                     if not (len(panel) == 4 and panel[0] in (0, 6)))
        verts.extend(points)
    return verts, faces


def rotor_marks(side):
    # Two staggered rows on the disc face share the dark, spinning tire draw.
    verts, faces = [], []
    for row, radius in enumerate((.166, .207)):
        for i in range(18):
            a = math.tau * (i + row * .36) / 18
            faces.append(tuple(range(len(verts), len(verts) + 5)))
            for j in range(5):
                t = side * j * math.tau / 5
                verts.append((side * .049, radius * math.cos(a) + .0055 * math.cos(t),
                              radius * math.sin(a) + .0055 * math.sin(t)))
    return verts, faces


def wheel_parts(side, radius, rear):
    """A single replaceable face with five curved split spokes, a rolled lip and five hub bolts."""
    # Allow 2 mm of loaded rubber compression. Keep a broad contact patch after simplification.
    radius += .002
    tire = revolve([(-.126, .309), (-.135, .34), (-.128, radius - .023), (-.114, radius - .004),
                    (-.087, radius), (.087, radius), (.114, radius - .004), (.127, radius - .022),
                    (.135, radius - .038), (.137, .342), (.134, .331), (.135, .309)], 40)
    barrel = revolve([(side * x, r) for x, r in
                      ((-.13, .315), (.135, .315), (.14, .31), (.14, .3), (.133, .296),
                       (.119, .286), (-.13, .286))], 40)
    spokes = []
    for i in range(5):
        a = math.tau * i / 5 + .31
        spokes.append(fork(side, a))
        y, z = .044 * math.cos(a), .044 * math.sin(a)
        spokes.append(cylinder((side * .086, y, z), (side * .1, y, z), .01, .008, 6))
    hub = lathe([(side * x, r) for x, r in ((.048, .073), (.081, .073), (.09, .058), (.09, .032), (.106, .028))], 20)
    disc = lathe([(side * x, r) for x, r in ((.027, .235), (.044, .235), (.048, .228), (.048, .125), (.062, .11))], 24)
    # Both axles carry their fixed red calipers on the inboard end of the wheelbase.
    rings = []
    for angle, scale in ((-.27, .68), (-.19, 1), (.11, .96), (.24, .85), (.38, .95), (.64, .96), (.73, .58)):
        section = ((.022, -.035), (.065, -.035), (.081, -.022), (.081, .024), (.07, .037), (.022, .037))
        rings.append([(side * x, (.209 + r * scale) * math.sin(angle),
                       (-1 if rear else 1) * (.209 + r * scale) * math.cos(angle)) for x, r in section])
    caliper = loft(rings, True)
    return merge(tire, rotor_marks(side)), merge(barrel, hub, *spokes), disc, caliper


def wheels(collection, hubs, mats):
    tread.rubber(mats["solar_tire"])
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        width, radius, station = hubs[name[6]]
        pivot = node(name, collection, pos=(x, WHEEL_Y, z))
        axle = node(name + "_axle", collection, pos=(side * width - x, radius - WHEEL_Y, station - z), parent=pivot)
        spin = node(name + "_spin", collection, parent=axle)
        for label, mesh in zip(("tire", "rim", "disc", "caliper"), wheel_parts(side, radius, name[6] == "r")):
            owner = axle if label == "caliper" else spin
            ob = part(name + "_" + label, collection, *mesh, mats["solar_" + label], owner)
            if label == "tire":
                tread.unwrap(ob.data)
            if label == "rim":
                mesh = bmesh.new()
                mesh.from_mesh(ob.data)
                bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=.00001)
                bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
                mesh.to_mesh(ob.data)
                mesh.free()
            ob.data.set_sharp_from_angle(angle=math.radians(37))


def door_trim(skin, side):
    """Follow both edges, sill and a recessed pull on the actual flank of each side."""
    sill = FIT["sillY"] + .009
    front = lambda y: front_z(FIT, y) + .009
    rear = lambda y: rear_z(FIT, y) - .009
    verts, faces = [], []

    def strip(points):
        for i, (y, z, dy, dz, lift) in enumerate(points):
            for sign in (-1, 1):
                u, v = y + sign * dy, z + sign * dz
                verts.append((side * (skin(side, u, v) + lift), u, v))
            if i:
                k = len(verts)
                faces.append((k - 4, k - 3, k - 1, k - 2))

    top = FIT["outline"][-1][0] - .007
    for edge in (front, rear):
        strip((y, edge(y), 0, .003, .003) for y in (sill + (top - sill) * i / 154 for i in range(155)))
    for y in (sill, top):
        strip((y, front(y) + (rear(y) - front(y)) * i / 96, .002, 0, .003) for i in range(97))
    strip((.79, -.06 + .018 * i, .016 * taper, 0, .004 + .004 * taper)
          for i, taper in enumerate((.12, .9, 1, 1, 1, 1, 1, 1, .9, .12)))
    return verts, faces


def build(collection, body, hubs):
    mats = make_materials({
        "solar_tire": ((.004, .0045, .005), .18, .59, {}),
        "solar_rim": ((.033, .035, .039), .78, .285, {}),
        "solar_disc": ((.024, .025, .028), .46, .48, {}),
        "solar_caliper": ((.24, .003, .001), .42, .32, {}),
        "solar_interior": ((.022, .026, .032), .21, .57, {}),
        "solar_shutline": ((.002, .002, .003), 0, 1, {"alpha": .52, "cull": False}),
    })
    bsdf = next(n for n in mats["solar_shutline"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Specular IOR Level"].default_value = 0
    mesh = body.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [f.vertices[:] for f in mesh.polygons])

    def skin(side, y, z):
        p = tree.ray_cast((side * 1.6, -z, y), (-side, 0, 0))[0]
        assert p and side * p.x > FIT["innerX"], f"Missing flank at {side}, {y}, {z}"
        return side * p.x

    # The kit mirrors a single bracket pair, so stay inside the narrower flank and its return edges.
    def width(y, z):
        # Low LOD draws the front fender up to 3 mm and the sill edge up to 5 mm farther inboard.
        inset = .012 if y > .75 else .008 if z > .28 or z < -.79 else .005 if y < .35 else 0
        return min(skin(side, y + dy, z + dz) for side in (-1, 1)
                   for dy in (-.002, 0, .002) for dz in (-.004, 0, .004)) - inset

    for side, tag in ((-1, "l"), (1, "r")):
        handle = part("door_handle_" + tag, collection, *door_trim(skin, side), mats["solar_shutline"])
        cockpit.door_card(collection, handle, side)
    build_dihedral_door(collection, FIT, width, mats["solar_interior"], part, node)
    wheels(collection, hubs, mats)
