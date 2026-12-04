"""Assemble and render the editable night scene from the game layout and Blender kit."""

import argparse
import json
from math import pi
from pathlib import Path
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from blockout import REVIEW, camera, collection, material, mesh


def render(views):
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

    for item in route["placements"]:
        place(item)

    def weather_surface(surface, color, roughness, scale):
        tree = surface.node_tree
        shader = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
        shader.inputs["Roughness"].default_value = roughness
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        coordinates = tree.nodes.new("ShaderNodeTexCoord")
        tree.links.new(coordinates.outputs["Object"], noise.inputs["Vector"])
        tones = tree.nodes.new("ShaderNodeMapRange")
        tones.inputs["To Min"].default_value = .76
        tones.inputs["To Max"].default_value = 1.08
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
    place({"piece": "tower", "at": tower["at"], "lateral": -tower["offset"]})
    train = route["train"]
    for car in range(train["cars"]):
        place({"piece": "commuter_car", "at": train["at"] + car * train["spacing"],
               "lateral": train["lateral"], "height": train["height"]})

    def frame_view(name, location, target, lens):
        view = bpy.data.objects[name]
        view.location = location
        view.rotation_euler = (target - location).to_track_quat("-Z", "Y").to_euler()
        view.data.lens = lens

    frame_view("02-crossing", position(684, -18.1, 2.7), position(728, -10, 2.6), 24)
    frame_view("03-hairpin", position(3770, -19, 18),
               position(4050, 2, 4).lerp(tower_center, .35) + Vector((0, 0, 20)), 24)
    frame_view("04-rail", position(4841, -13.5, 2.6), position(4921, -4, 4.5), 26)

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
    weather_surface(paving, paving_color.outputs["Color"], .77, 9)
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
            light("Plaza street fill", position(at, side * 16, 7), (.55, .70, 1), 950, 2.7)
            light("Plaza warm shopfront", position(at + 8, side * 18, 3.5), (1, .69, .40), 1150, 1.4)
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
    for side in (-1, 1):
        for altitude in (9, 55, 108):
            light("Tower steel fill", tower_center + tower_forward * (side * 37) + Vector((0, 0, altitude)),
                  (1, .22, .06), 16_000, 4)
    moon = light("Blue-hour fill", Vector((0, 0, 60)), (.41, .57, 1), .42, 0, "SUN")
    moon.rotation_euler = (.64, -.75, pi * .48)
    scene.world.use_nodes = True
    sky = scene.world.node_tree
    background = next(node for node in sky.nodes if node.type == "BACKGROUND")
    sky_direction = sky.nodes.new("ShaderNodeTexCoord")
    cloud = sky.nodes.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value = 5
    cloud.inputs["Detail"].default_value = 3
    sky.links.new(sky_direction.outputs["Normal"], cloud.inputs["Vector"])
    sky_tones = sky.nodes.new("ShaderNodeValToRGB")
    sky_tones.color_ramp.elements[0].color = (.021, .041, .083, 1)
    sky_tones.color_ramp.elements[1].color = (.087, .133, .225, 1)
    sky.links.new(cloud.outputs["Fac"], sky_tones.inputs[0])
    sky.links.new(sky_tones.outputs["Color"], background.inputs["Color"])
    background.inputs["Strength"].default_value = .58
    scene.view_settings.exposure = .58
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 18
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 960, 576
    scene.camera = bpy.data.objects["05-tower"]
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-night-scene.blend"))
    REVIEW.mkdir(parents=True, exist_ok=True)
    for name in views:
        scene.camera = overview if name == "01-route" else bpy.data.objects[name]
        scene.render.filepath = str(REVIEW / f"night-{name}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--views", nargs="*", default=["02-crossing", "03-hairpin", "04-rail", "05-tower"])
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    render(args.views)
