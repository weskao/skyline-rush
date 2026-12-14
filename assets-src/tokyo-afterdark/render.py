"""Assemble and render the editable night scene from the game layout and Blender kit."""

import argparse
import json
from math import pi
from pathlib import Path
import subprocess
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from blockout import REVIEW, camera, collection, material, mesh

VIEWS = ["02-crossing", "02b-crossing-corner", "03-hairpin", "04-rail", "04b-rail-side", "04c-train", "05-tower",
         "06-station-entry", "07-alley", "08-viaduct", "08b-viaduct-deck"]


def corners(objects):
    return [obj.matrix_world @ Vector(corner) for obj in objects for corner in obj.bound_box]


def fit_view(scene, view, objects, margin=.05):
    """Aim at the objects' bounds and take the longest lens (whole millimetres) that keeps every corner in frame."""
    bpy.context.view_layer.update()  # new objects have no world matrix until the depsgraph runs
    points = corners(objects)
    middle = sum(points, Vector()) / len(points)
    view.rotation_euler = (middle - view.location).to_track_quat("-Z", "Y").to_euler()
    for lens in range(60, 11, -1):
        view.data.lens = lens
        bpy.context.view_layer.update()
        projected = [world_to_camera_view(scene, view, point) for point in points]
        if all(margin <= p.x <= 1 - margin and margin <= p.y <= 1 - margin and p.z > 0 for p in projected):
            return lens
    raise AssertionError(f"{view.name}: {', '.join(obj.name for obj in objects)} do not fit at 12 mm")


def sight_lines(scene, view, targets):
    """Report which named points the camera sees unobstructed: the first hit is the target object itself or near the point."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for label, point, target in targets:
        direction = point - view.location
        hit, location, _, _, obj, _ = scene.ray_cast(depsgraph, view.location, direction.normalized(),
                                                      distance=direction.length)
        clear = not hit or obj == target or (location - point).length < 1.5
        where = "clear" if clear else f"blocked by {obj.name} at {(location - view.location).length:.1f} m"
        print(f"{view.name} sight line to {label}: {where}")


def blue_hour_sky(scene):
    """Indigo zenith over a lighter violet horizon band, with soft cloud bodies; controlled, not neon."""
    scene.world.use_nodes = True
    sky = scene.world.node_tree
    background = next(node for node in sky.nodes if node.type == "BACKGROUND")
    # In a world shader "Generated" is the view direction ("Normal" points back at the camera).
    direction = sky.nodes.new("ShaderNodeTexCoord")
    axes = sky.nodes.new("ShaderNodeSeparateXYZ")
    sky.links.new(direction.outputs["Generated"], axes.inputs[0])
    gradient = sky.nodes.new("ShaderNodeValToRGB")
    stops = gradient.color_ramp.elements
    stops[0].position, stops[0].color = 0, (.13, .082, .14, 1)
    stops[1].position, stops[1].color = .62, (.008, .018, .062, 1)
    band = stops.new(.1)
    band.color = (.04, .058, .15, 1)
    sky.links.new(axes.outputs["Z"], gradient.inputs[0])
    cloud = sky.nodes.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value = 4
    cloud.inputs["Detail"].default_value = 6
    cloud.inputs["Roughness"].default_value = .58
    sky.links.new(direction.outputs["Generated"], cloud.inputs["Vector"])
    bodies = sky.nodes.new("ShaderNodeMapRange")
    bodies.inputs["From Min"].default_value = .42
    bodies.inputs["From Max"].default_value = .68
    bodies.inputs["To Min"].default_value = 1.0
    bodies.inputs["To Max"].default_value = .55
    sky.links.new(cloud.outputs["Fac"], bodies.inputs["Value"])
    shade = sky.nodes.new("ShaderNodeMixRGB")
    shade.blend_type = "MULTIPLY"
    shade.inputs[0].default_value = 1
    sky.links.new(gradient.outputs["Color"], shade.inputs[1])
    sky.links.new(bodies.outputs["Result"], shade.inputs[2])
    sky.links.new(shade.outputs["Color"], background.inputs["Color"])
    background.inputs["Strength"].default_value = .82


def render(views, samples=18):
    route = json.loads(subprocess.check_output(["node", str(HERE / "route-frames.mjs")]))
    frames = [tuple(Vector(value) for value in frame) for frame in route["frames"]]

    def frame(at):
        index, alpha = divmod(at, route["step"])
        a, b = frames[index], frames[min(index + 1, len(frames) - 1)]
        return [start.lerp(end, alpha / route["step"]) for start, end in zip(a, b)]

    def position(at, side, height):
        point, right, _, up = frame(at)
        return point + right * side + up * height

    bpy.ops.wm.open_mainfile(filepath=str(HERE / "tokyo-route-blockout.blend"))
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | night scene"
    overview = scene.camera
    for name in ("City massing", "Landmark blockout"):
        for obj in list(bpy.data.collections[name].objects):
            if obj.name.startswith("Plaza zebra"):
                obj.location.z -= route["crosswalk"][0]["height"]
                obj.scale.z = .4
            elif not obj.name.startswith("Finish"):
                bpy.data.objects.remove(obj, do_unlink=True)
    kit = collection("Tokyo | models placed from game")
    with bpy.data.libraries.load(str(HERE / "tokyo-afterdark.blend")) as (source, target):
        target.meshes = source.meshes
    pieces = {data.name: data for data in target.meshes}

    def place(item):
        at, name = item["at"], item["piece"]
        point, right, forward, up = (Vector(value) for value in item["frame"]) if "frame" in item else frame(at)
        orientation = Matrix((right, forward, up)).transposed()
        obj = bpy.data.objects.new(name, pieces[name])
        obj.location = point + right * item["lateral"] + up * item.get("height", 0)
        obj.rotation_euler = (orientation @ Matrix.Rotation(item.get("yaw", 0), 3, "Z")).to_euler()
        x, height, length = item.get("scale", (1, 1, 1))
        obj.scale = (x, length, height)
        kit.objects.link(obj)
        return obj

    placed = [place(item) for item in route["placements"]]

    def weather_surface(surface, color, roughness, scale, tones_range=(.76, 1.08)):
        tree = surface.node_tree
        shader = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
        shader.inputs["Roughness"].default_value = roughness
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        coordinates = tree.nodes.new("ShaderNodeTexCoord")
        tree.links.new(coordinates.outputs["Object"], noise.inputs["Vector"])
        tones = tree.nodes.new("ShaderNodeMapRange")
        tones.inputs["To Min"].default_value, tones.inputs["To Max"].default_value = tones_range
        tree.links.new(noise.outputs["Fac"], tones.inputs["Value"])
        tint = tree.nodes.new("ShaderNodeMixRGB")
        tint.blend_type = "MULTIPLY"
        tint.inputs[0].default_value = 1
        tree.links.new(color, tint.inputs[1])
        tree.links.new(tones.outputs["Result"], tint.inputs[2])
        tree.links.new(tint.outputs["Color"], shader.inputs["Base Color"])
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .17
        bump.inputs["Distance"].default_value = .025
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])

    plaster = bpy.data.materials["Street structure"]
    plaster_color = next(node for node in plaster.node_tree.nodes if node.type == "VERTEX_COLOR")
    weather_surface(plaster, plaster_color.outputs["Color"], .65, 5)
    wires = bpy.data.curves.new("Crossarm wire runs", "CURVE")
    wires.dimensions = "3D"
    wires.bevel_depth = .024
    for run in route["utilityCables"]:
        strand = wires.splines.new("POLY")
        strand.points.add(len(run) - 1)
        for point, coordinate in zip(strand.points, run):
            point.co = (*coordinate, 1)
    wires.materials.append(material("Utility cable", (.019, .023, .032)))
    kit.objects.link(bpy.data.objects.new("Crossarm wire runs", wires))
    tower = route["tower"]
    tower_center = position(tower["at"], -tower["offset"], 0)
    tower_forward = frame(tower["at"])[2]
    tower_model = place({"piece": "tower", "at": tower["at"], "lateral": -tower["offset"]})
    train = route["train"]
    for car in range(train["cars"]):
        place({"piece": "commuter_car", "at": train["at"] + car * train["spacing"],
               "lateral": train["lateral"], "height": train["height"]})

    cameras = overview.users_collection[0]

    def frame_view(name, location, target, lens):
        view = bpy.data.objects.get(name) or camera(name, location, target, cameras)
        view.location = location
        view.rotation_euler = (target - location).to_track_quat("-Z", "Y").to_euler()
        view.data.lens = lens
        return view

    frame_view("02-crossing", position(684, -18.1, 2.7), position(728, -10, 2.6), 24)
    # Back across the crossing from the far corner: the right-hand street wall, alley mouth and tactile strip.
    frame_view("02b-crossing-corner", position(756, 17.6, 1.6), position(704, -1, .2), 22)
    frame_view("04-rail", position(4841, -13.5, 2.6), position(4921, -4, 4.5), 26)
    # Station side: stair canopy, kiosk and bicycle rack before the deck end, fascia and the train in its start pose.
    frame_view("04b-rail-side", position(4796, -11.5, 1.6), position(4884, -13, 5.2), 20)
    # Near the deck at stair-landing height: the jade train, layered fascia and warm soffit (the street view hides the cars).
    frame_view("04c-train", position(4920, -30, 6), position(4984, -4, 4.6), 30)

    ground = collection("Tokyo | surface and lighting")
    concrete = material("Dark urban ground", (.037, .044, .057))
    for sign in (-1, 1):
        vertices = [point + side * edge * sign - up * (depth) for point, side, _, up in frames
                    for edge, depth in ((16, .18), (158, 3.3))]
        faces = [(i, i + 1, i + 3, i + 2) if sign > 0 else (i + 2, i + 3, i + 1, i)
                 for i in range(0, len(vertices) - 2, 2)]
        mesh(f"Street ground {sign}", vertices, faces, concrete, ground)
    paving = material("Tokyo curb, sidewalk and tactile paving", (.3, .3, .3))
    paving_color = paving.node_tree.nodes.new("ShaderNodeVertexColor")
    paving_color.layer_name = "Finish"
    # Wet concrete reads mid-grey at night; the game's light paving colours would otherwise glare under the lamps.
    weather_surface(paving, paving_color.outputs["Color"], .52, 9, (.4, .6))
    # Rain film on the pavement: a thin glossy coat catches lamp and window glints.
    paving_shader = next(node for node in paving.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    # A broad rough specular lobe turned the whole pavement into a pale sheet: keep the gloss in the thin sharp coat.
    paving_shader.inputs["Specular IOR Level"].default_value = .3
    paving_shader.inputs["Coat Weight"].default_value = .2
    paving_shader.inputs["Coat Roughness"].default_value = .12
    shoulder = next(node for node in bpy.data.materials["Sidewalk and pylons"].node_tree.nodes
                    if node.type == "BSDF_PRINCIPLED")
    shoulder.inputs["Base Color"].default_value = (.2, .21, .235, 1)
    shoulder.inputs["Specular IOR Level"].default_value = .3
    shoulder.inputs["Coat Weight"].default_value = .2
    shoulder.inputs["Coat Roughness"].default_value = .14
    streets = route["streets"]
    pavement = mesh("Tokyo route-registered curb and sidewalks", streets["vertices"], streets["faces"], paving, ground)
    finish = pavement.data.color_attributes.new(name="Finish", type="FLOAT_COLOR", domain="POINT")
    finish.data.foreach_set("color", [channel for rgba in streets["colors"] for channel in rgba])
    asphalt = bpy.data.materials["Road | dark graphite"]
    tree = asphalt.node_tree
    shader = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (.037, .048, .065, 1)
    shader.inputs["Metallic"].default_value = .05
    shader.inputs["Coat Weight"].default_value = .35
    shader.inputs["Coat Roughness"].default_value = .14
    texture = tree.nodes.new("ShaderNodeTexNoise")
    texture.inputs["Scale"].default_value = 1.8
    coords = tree.nodes.new("ShaderNodeTexCoord")
    tree.links.new(coords.outputs["Object"], texture.inputs["Vector"])
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = .25
    ramp.color_ramp.elements[0].color = (.17, .17, .17, 1)
    ramp.color_ramp.elements[1].position = .72
    ramp.color_ramp.elements[1].color = (.48, .48, .48, 1)
    tree.links.new(texture.outputs["Fac"], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], shader.inputs["Roughness"])
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .25
    bump.inputs["Distance"].default_value = .03
    tree.links.new(texture.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])

    branch_material = bpy.data.materials["Tokyo shortcut asphalt and road paint"]
    branch_shader = next(node for node in branch_material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    branch_shader.inputs["Coat Weight"].default_value = .31
    branch_shader.inputs["Coat Roughness"].default_value = .24
    branch_color = next(node for node in branch_material.node_tree.nodes if node.type == "VERTEX_COLOR")
    weather_surface(branch_material, branch_color.outputs["Color"], .6, 7)

    shortcut = {branch: [tuple(Vector(value) for value in values) for values in samples]
                for branch, samples in route["shortcutFrames"].items()}

    def on_branch(branch, i, side, height):
        point, right, _, up = shortcut[branch][i]
        return point + right * side + up * height

    # On shortcut B's deck where the retained fill gives way to piers: parapet lamps, rail and the main road below right.
    frame_view("08b-viaduct-deck", on_branch("B", 25, 2.4, 1.45), on_branch("B", 41, -.5, 1.1), 22)
    construction = frame_view("03-hairpin", position(3800, -17, 9), position(4020, 0, 20), 24)
    crane = min((obj for obj in placed if obj.data.name == "work_crane"),
                key=lambda obj: (obj.location - construction.location).length)
    print("03-hairpin lens", fit_view(scene, construction, [tower_model, crane]))
    tower_top = max(corners([tower_model]), key=lambda point: point.z)
    sight_lines(scene, construction, [("tower tip", tower_top, tower_model),
                                      ("tower base", tower_center + Vector((0, 0, 4)), tower_model),
                                      ("crane mast", crane.matrix_world @ Vector((0, 0, 52)), crane)])

    def light(name, location, color, power, radius, kind="POINT"):
        data = bpy.data.lights.new(name, kind)
        data.color = color
        data.energy = power
        if kind == "POINT":
            data.shadow_soft_size = radius
        node = bpy.data.objects.new(name, data)
        ground.objects.link(node)
        node.location = location
        return node

    for at in range(580, 880, 26):
        for side in (-1, 1):
            light("Plaza street fill", position(at, side * 16, 7), (.55, .70, 1), 560, 2.7)
            # At the set-back shopfront line (frontages now start at 22.9 m), not over the open pavement.
            light("Plaza warm shopfront", position(at + 8, side * 21.6, 3.5), (1, .69, .40), 900, 1.4)
    for item in route["placements"]:
        if item["piece"] != "noren_shop":
            continue
        p, r, _, u = (Vector(value) for value in item["frame"]) if "frame" in item else frame(item["at"])
        side = item["lateral"]
        light("Neighborhood storefront spill", p + r * (side * .7) + u * 2.3, (1, .63, .33), 620, 1.05)
    for at in range(3100, 4600, 28):
        for side in (-1, 1):
            light("Construction spill", position(at, side * 13.4, 2.3), (1, .56, .22), 1050, .58)
    rail = route["rail"]
    for at in range(rail["from"] + 14, rail["to"], 28):
        for side in (-1, 1):
            light("Rail sodium spill", position(at, side * 10.7, 3.9), (1, .53, .19), 1550, 1.2)
    for name, at, side in (("06-station-entry", 4806, -1), ("07-station-exit", 5322, 1)):
        camera(name, position(at - 16, side * 7, 2.7), position(at + 27, side * 15, 2),
               scene.camera.users_collection[0], lens=26)
        light("Station sidewalk spill", position(at + 26, side * 17, 4), (1, .64, .32), 1100, .85)
    for at in range(9170, 10300, 37):
        for side in (-1, 1):
            light("Finish boulevard lamps", position(at, side * 15, 6.4), (.36, .66, 1), 2100, .72)
    # Shortcut B's parapet lamps (game: every third segment once the branch leaves the main road).
    for i in range(18, 106, 3):
        for side in (-1, 1):
            light("Shortcut B parapet lamp", on_branch("B", i, side * 4.95, .6), (1, .66, .34), 40, .06)
    # Lamp masts on the worksite platform flood the yard and the fence line.
    for obj in placed:
        if obj.data.name != "work_site_props":
            continue
        lamp = light("Worksite flood lamp", obj.matrix_world @ Vector((-1.05, -4.2, 7.0)), (1, .87, .7), 900, 0, "AREA")
        lamp.data.size, lamp.data.size_y, lamp.data.shape = 1.2, .3, "RECTANGLE"
        aim = obj.matrix_world.to_3x3() @ Vector((-1, 0, -.55))
        lamp.rotation_euler = aim.to_track_quat("-Z", "Y").to_euler()
        light("Site office window glow", obj.matrix_world @ Vector((-1.6, 0, 4.0)), (1, .7, .42), 70, .8)
    for side in (-1, 1):
        # The lowest fill stays dim so the plaza floor does not read as flat orange.
        for altitude, power in ((9, 3_500), (55, 16_000), (108, 16_000)):
            light("Tower steel fill", tower_center + tower_forward * (side * 37) + Vector((0, 0, altitude)),
                  (1, .22, .06), power, 4)
    moon = light("Blue-hour fill", Vector((0, 0, 60)), (.41, .57, 1), .42, 0, "SUN")
    moon.rotation_euler = (.64, -.75, pi * .48)
    blue_hour_sky(scene)
    scene.view_settings.exposure = .52
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 960, 576
    scene.camera = bpy.data.objects["05-tower"]
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-night-scene.blend"), compress=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    for name in views:
        scene.camera = overview if name == "01-route" else bpy.data.objects[name]
        scene.render.filepath = str(REVIEW / f"night-{name}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--views", nargs="*", default=VIEWS)
    parser.add_argument("--samples", type=int, default=18, help="Cycles samples; lower for quick framing checks")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    render(args.views, args.samples)
