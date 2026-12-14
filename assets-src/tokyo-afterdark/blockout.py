"""Build Tokyo's route review master and clay views from the live game frame."""

import json
from math import radians
from pathlib import Path
import random
import subprocess
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
REVIEW = ROOT / ".artifacts" / "tokyo-afterdark"
CROSSING = 712
HAIRPIN = 4180
RAIL = 4880


def mesh(name, vertices, faces, material, collection):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.materials.append(material)
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    return obj


def collection(name):
    data = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(data)
    return data


def material(name, color):
    data = bpy.data.materials.new(name)
    data.diffuse_color = (*color, 1)
    data.use_nodes = True
    shader = next(node for node in data.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = data.diffuse_color
    return data


def box(name, center, size, yaw, surface, destination):
    x, y, z = (value / 2 for value in size)
    vertices = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
                (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = mesh(name, vertices, faces, surface, destination)
    obj.location = center
    obj.rotation_euler.z = yaw
    return obj


def beam(name, start, end, width, surface, destination):
    direction = end - start
    obj = box(name, (start + end) * .5, (width, width, direction.length), 0, surface, destination)
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()


def camera(name, location, target, destination, *, span=None, lens=32):
    data = bpy.data.cameras.new(name)
    data.clip_end = 30_000
    data.lens = lens
    if span:
        data.type = "ORTHO"
        data.ortho_scale = span
    obj = bpy.data.objects.new(name, data)
    destination.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (target - location).to_track_quat("-Z", "Y").to_euler()
    return obj


def flight_guides(route):
    guides = collection("Tokyo | procedural flight reference (non-rendering)")
    guides.hide_render = True
    for guide in route["flightGuides"]:
        name = f"Flight eligibility centerline | {guide['from']}–{guide['to']} m"
        curve = bpy.data.curves.new(name, type="CURVE")
        curve.dimensions = "3D"
        spline = curve.splines.new("POLY")
        spline.points.add(len(guide["points"]) - 1)
        for point, co in zip(spline.points, guide["points"], strict=True):
            point.co = (*co, 1)
        obj = bpy.data.objects.new(name, curve)
        guides.objects.link(obj)
        obj.hide_render = True
        obj["lane_m"] = guide["lane"]
        obj["altitude_m"] = guide["altitude"]
        obj["not_driveable_surface"] = True
        obj["source"] = "src/race-tracks.ts; src/track-paths.ts"


def build():
    route = json.loads(subprocess.check_output(["node", str(HERE / "route-frames.mjs")]))
    frames = [tuple(Vector(value) for value in values) for values in route["frames"]]
    assert route["step"] == 4 and route["length"] == 10_000 and len(frames) == 2915
    tower = route["tower"]

    def frame(distance):
        return frames[distance // route["step"]]

    def place(distance, side=0, height=0):
        center, right, _, up = frame(distance)
        return center + right * side + up * height

    def yaw(distance):
        return frame(distance)[1].xy.angle_signed(Vector((1, 0)))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | route blockout"
    scene.unit_settings.system = "METRIC"
    road = collection("Road and continuation")
    city = collection("City massing")
    landmarks = collection("Landmark blockout")
    cameras = collection("Review cameras")
    asphalt = material("Road | dark graphite", (.14, .17, .22))
    concrete = material("Sidewalk and pylons", (.44, .46, .52))
    paint = material("Road markings", (.86, .88, .82))
    navy = material("City backdrop", (.16, .2, .28))
    glass = material("Crossing | cyan volumes", (.12, .55, .65))
    amber = material("Works | amber volumes", (.92, .52, .15))
    red = material("Tower | red legs", (.71, .15, .084))
    jade = material("Rail | jade", (.12, .41, .35))

    def strip(name, left, right, surface, elevation=0):
        verts = [center + side * offset + up * elevation for center, side, _, up in frames for offset in (left, right)]
        faces = [(i, i + 1, i + 3, i + 2) for i in range(0, len(verts) - 2, 2)]
        mesh(name, verts, faces, surface, road)

    strip("24 m driving surface", -12, 12, asphalt)
    flight_guides(route)
    shortcuts = collection("Tokyo | playable shortcuts")
    for branch in route["shortcutMeshes"]:
        vertices = list(zip(branch["vertices"][::3], [-z for z in branch["vertices"][2::3]], branch["vertices"][1::3]))
        faces = list(zip(branch["indices"][::3], branch["indices"][1::3], branch["indices"][2::3]))
        obj = mesh(f"Shortcut {branch['id']} pavement and details", vertices, faces, asphalt, shortcuts)
        surface = obj.data.color_attributes.new(name="Shortcut surface", type="FLOAT_COLOR", domain="POINT")
        for index, item in enumerate(surface.data):
            item.color = (*branch["colors"][index * 3:index * 3 + 3], 1)
    branch_material = material("Tokyo shortcut asphalt and road paint", (.14, .17, .22))
    nodes = branch_material.node_tree.nodes
    colors = nodes.new("ShaderNodeVertexColor")
    colors.layer_name = "Shortcut surface"
    shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = .72
    branch_material.node_tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
    for obj in shortcuts.objects:
        obj.data.materials[0] = branch_material
    for sign in (-1, 1):
        strip(f"Shoulder {sign}", *sorted((12 * sign, 17 * sign)), concrete, -.04)
        strip(f"Edge marking {sign}", *sorted((11.45 * sign, 11.6 * sign)), paint, .025)
    for distance in range(16, 11656, 28):
        for lane in (-6, 0, 6):
            box("Lane dash", place(distance, lane, .018), (.13, 7, .03), yaw(distance), paint, road)

    rng = random.Random(7007)
    for d in range(40, 11_560, 140):
        for sign in (-1, 1):
            for row in range(3):
                gap = (650 <= d <= 795 or 3120 <= d <= 4600 or 4850 <= d <= 5330 or 9270 <= d <= 9980)
                if row == 0 and gap:
                    continue
                if sign < 0 and tower["preview"] - 240 <= d <= tower["at"] + 120:
                    continue
                width = rng.uniform(17, 36)
                height = rng.uniform(14, 70) + 30 * row
                center = place(d, sign * (32 + 79 * row + rng.uniform(0, 22)))
                if any((p.xy - center.xy).length_squared < (17 + width) ** 2 for p, _, _, _ in frames[::5]):
                    continue
                center.z += height * .5 - 1
                box("City block", center, (width, width * 1.2, height), yaw(d), navy, city)

    for stripe in route["crosswalk"]:
        d = stripe["at"]
        width, height, depth = stripe["scale"]
        box("Plaza zebra", place(d, stripe["lateral"], stripe["height"]), (width, depth, height),
            yaw(d) + stripe.get("yaw", 0), paint, landmarks)
    for d in (CROSSING - 16, CROSSING + 16):
        for sign in (-1, 1):
            box("Stepped LED podium", place(d, sign * 33, 8), (28, 19, 16), yaw(d), glass, landmarks)
            box("Stepped LED tower", place(d, sign * 40, 26), (23, 17, 35), yaw(d), navy, landmarks)

    for d in range(3140, 4590, 28):
        for sign in (-1, 1):
            box("Work zone edge", place(d, sign * 14, .65), (.7, 22, 1.4), yaw(d), amber, landmarks)
    crane_at = place(HAIRPIN, 66)
    crane_top = crane_at + Vector((0, 0, 55))
    beam("Tower crane mast", crane_at, crane_top, 2.5, amber, landmarks)
    beam("Tower crane jib", crane_top - Vector((16, 0, 0)), crane_top + Vector((46, 0, 0)), 1.8, amber, landmarks)
    for d in (3900, 4020, 4140, 4240, 4380):
        box("Construction volume", place(d, 38, 4), (16, 24, 8), yaw(d), concrete, landmarks)

    for d in range(RAIL + 12, 5300, 28):
        for sign in (-1, 1):
            box("Railway pier", place(d, sign * 15, 3.4), (3.5, 3.7, 7), yaw(d), concrete, landmarks)
        box("Flat railway deck", place(d, 0, 7.5), (36, 28, 1.3), yaw(d), concrete, landmarks)
    for d in (4972, 4996, 5020, 5044):
        box("Commuter train volume", place(d, 3, 9.9), (3.8, 23.6, 3.5), yaw(d), jade, landmarks)

    center = place(tower["at"], -tower["offset"])
    for x in (-1, 1):
        for y in (-1, 1):
            base = center + Vector((x * 33, y * 33, 5))
            deck = center + Vector((x * 11, y * 11, 98))
            crown = center + Vector((x * 3, y * 3, 142))
            beam("Tower splayed leg", base, deck, 4, red, landmarks)
            beam("Tower upper leg", deck, crown, 2.3, red, landmarks)
    box("Tower plinth", center + Vector((0, 0, 2.5)), (76, 76, 5), 0, concrete, landmarks)
    box("Observation deck", center + Vector((0, 0, 100)), (29, 29, 7), 0, amber, landmarks)
    box("Tower mast", center + Vector((0, 0, 151)), (2.8, 2.8, 30), 0, red, landmarks)
    for sign in (-1, 1):
        box("Finish post", place(10_000, sign * 14, 4.2), (1.7, 2, 8.4), yaw(10_000), glass, landmarks)
    box("Finish gantry", place(10_000, 0, 8.4), (29, 2.0, 1.4), yaw(10_000), glass, landmarks)

    xs, ys = ([point[axis] for point, _, _, _ in frames] for axis in (0, 1))
    focus = Vector(((min(xs) + max(xs)) * .5, (min(ys) + max(ys)) * .5, 0))
    span = max(max(xs) - min(xs) + 440, (max(ys) - min(ys) + 440) * 1.6)
    overview = camera("01 · Bird's-eye route", focus + Vector((0, -80, 7900)), focus, cameras, span=span)
    review = {"01-route": overview}
    for label, d in (("02-crossing", 664), ("03-hairpin", 4056), ("04-rail", 4856), ("05-tower", tower["preview"])):
        point, _, forward, _ = frame(d)
        location = point + Vector((0, 0, 4.7))
        target = point + forward * 48
        if label == "03-hairpin":
            location = place(HAIRPIN, 296, 420)
            target = place(HAIRPIN, 88)
        if label == "05-tower":
            target = point.lerp(center, .13) + Vector((0, 0, 12))
        review[label] = camera(label, location, target, cameras, lens=25)
    for name, station in (("06-residential", 1752), ("07-alley", 2370), ("08-viaduct", 7580)):
        if name == "06-residential":
            point, _, forward, _ = frame(station)
        else:
            branch = "A" if name == "07-alley" else "B"
            point, _, forward, _ = (Vector(v) for v in route["shortcutViews"][branch])
        review[name] = camera(name, point + Vector((0, 0, 3.3)), point + forward * 52, cameras, lens=26)
    scene.camera = overview

    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = "BOTH"
    scene.display.shading.show_shadows = True
    scene.display.shading.background_type = "WORLD"
    scene.world = bpy.data.worlds.new("Slate clay background")
    scene.world.color = (.05, .065, .09)
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    bpy.context.preferences.filepaths.save_version = 0
    REVIEW.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-route-blockout.blend"), compress=True)
    if "--render" in sys.argv:
        for label, view in review.items():
            scene.camera = view
            scene.render.filepath = str(REVIEW / f"clay-{label}.png")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build()
