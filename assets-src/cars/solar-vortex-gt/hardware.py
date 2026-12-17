"""Solar Vortex GT door hardware and wheels. Body dimensions are in metres in the game frame."""
import json
import math
import sys
from pathlib import Path

from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE.parent / "roadster2/build"), str(HERE.parent / "crimson-gt/build")]

from door_kit import build_conventional_door, front_z
from gt_parts import _bar, lathe, revolve
from roadster_geom import cylinder, extrude, merge, node, part
from roadster_materials import make_materials
from roadster_parts import WHEELS, WHEEL_Y

FIT = json.loads((HERE / "door-fit.json").read_text())


def wheel_parts(side, radius):
    """A single replaceable face with six forked spokes, a rolled lip and five hub bolts."""
    tire = revolve([(-.126, .309), (-.135, .34), (-.128, radius - .023), (-.114, radius - .006),
                    (-.087, radius), (.087, radius), (.114, radius - .006), (.127, radius - .022),
                    (.135, radius - .038), (.137, .342), (.134, .331), (.135, .309)], 48)
    barrel = revolve([(side * x, r) for x, r in
                      ((-.13, .315), (.135, .315), (.14, .31), (.14, .3), (.133, .296),
                       (.126, .297), (.119, .286), (-.13, .286))], 48)
    spokes = []
    for i in range(6):
        a = i * math.tau / 6 + .1
        spokes.append(_bar(side, .094, .032, a, .048, .018, a, .13, .014))
        for sign in (-1, 1):
            spokes.append(_bar(side, .103, .024, a, .117, .012, a + sign * .21, .299, .009))
    hub = lathe([(side * x, r) for x, r in ((.063, .073), (.124, .072), (.132, .058), (.132, .036), (.139, .029))], 24)
    for i in range(5):
        a = i * math.tau / 5
        y, z = .046 * math.cos(a), .046 * math.sin(a)
        spokes.append(cylinder((side * .131, y, z), (side * .14, y, z), .009, .007, 6))
    disc = lathe([(side * x, r) for x, r in ((.042, .235), (.065, .235), (.068, .228), (.068, .121), (.08, .11))], 32)
    caliper = extrude([(side * .04, y, z) for y, z in
                       ((-.04, .168), (.035, .159), (.138, .121), (.151, .169), (.054, .241), (-.04, .245))],
                      (side * .05, 0, 0))
    return tire, merge(barrel, hub, *spokes), disc, caliper


def wheels(collection, hubs, mats):
    for name, (x, z) in WHEELS.items():
        side = -1 if x < 0 else 1
        width, radius, station = hubs[name[6]]
        pivot = node(name, collection, pos=(x, WHEEL_Y, z))
        axle = node(name + "_axle", collection, pos=(side * width - x, radius - WHEEL_Y, station - z), parent=pivot)
        spin = node(name + "_spin", collection, parent=axle)
        for label, mesh in zip(("tire", "rim", "disc", "caliper"), wheel_parts(side, radius)):
            owner = axle if label == "caliper" else spin
            ob = part(name + "_" + label, collection, *mesh, mats["solar_" + label], owner)
            ob.data.set_sharp_from_angle(angle=math.radians(37))


def door_trim(skin, side):
    """Follow both edges, sill and a recessed pull on the actual flank of each side."""
    sill = FIT["sillY"] + .009
    front = lambda y: front_z(FIT, y) + .009
    rear = lambda y: FIT["rearZ"] - FIT["rearSlope"] * (y - FIT["sillY"]) - .009
    verts, faces = [], []

    def strip(points):
        for i, (y, z, dy, dz, lift) in enumerate(points):
            for sign in (-1, 1):
                u, v = y + sign * dy, z + sign * dz
                verts.append((side * (skin(side, u, v) + lift), u, v))
            if i:
                k = len(verts)
                faces.append((k - 4, k - 3, k - 1, k - 2))

    for edge in (front, rear):
        strip((y, edge(y), 0, .003, .003) for y in (sill + i * .015 for i in range(56)))
    strip((sill, front(sill) + (rear(sill) - front(sill)) * i / 60, .003, 0, .003) for i in range(61))
    strip((.79, -.06 + .018 * i, .016 * taper, 0, .004 + .004 * taper)
          for i, taper in enumerate((.12, .9, 1, 1, 1, 1, 1, 1, .9, .12)))
    return verts, faces


def build(collection, body, hubs):
    mats = make_materials({
        "solar_tire": ((.004, .0045, .005), .18, .59, {}),
        "solar_rim": ((.042, .045, .051), .88, .245, {}),
        "solar_disc": ((.052, .054, .055), .81, .37, {}),
        "solar_caliper": ((.4, .008, .003), .45, .29, {}),
        "solar_interior": ((.022, .026, .032), .21, .57, {}),
        "solar_shutline": ((.03, .033, .04), .16, .6, {}),
    })
    mesh = body.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [f.vertices[:] for f in mesh.polygons])

    def skin(side, y, z):
        p = tree.ray_cast((side * 1.6, -z, y), (-side, 0, 0))[0]
        assert p and side * p.x > FIT["innerX"], f"Missing flank at {side}, {y}, {z}"
        return side * p.x

    # The kit mirrors a single bracket pair, so stay inside the narrower flank and its return edges.
    def width(y, z):
        # Low LOD draws the front fender up to 3 mm farther inboard.
        inset = .003 if z < FIT["frontZ"] else 0
        return min(skin(side, y + dy, z + dz) for side in (-1, 1)
                   for dy in (-.007, 0, .007) for dz in (-.007, 0, .007)) - inset

    for side, tag in ((-1, "l"), (1, "r")):
        part("door_handle_" + tag, collection, *door_trim(skin, side), mats["solar_shutline"])
    build_conventional_door(collection, FIT, width, mats["solar_interior"], part, node)
    wheels(collection, hubs, mats)
