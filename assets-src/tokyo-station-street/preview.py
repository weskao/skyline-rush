"""Stage the kit for a standalone driver-height preview."""

from mathutils import Vector
from pathlib import Path

import bpy


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(name, point, target, power, size, colour):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.size, data.color = power, size, colour
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = point
    aim(obj, target)


def slab(name, centre, size, colour, roughness):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*colour, 1)
    material.use_nodes = True
    shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = material.diffuse_color
    shader.inputs["Roughness"].default_value = roughness
    obj.data.materials.append(material)


def render(path, *, clay=False):
    scene = bpy.context.scene
    placements = (
        ("station_stair_canopy", (-3.7, .35, 0), -.12),
        ("station_kiosk", (1.48, .0, 0), .04),
        ("station_wayfinding_pylon", (4.40, -.7, 0), .10),
    )
    for name, point, angle in placements:
        obj = bpy.data.objects[name]
        obj.location, obj.rotation_euler.z = point, angle
    slab("Wet street", (0, 0, -.22), (120, 105, .10), (.022, .031, .048), .22)
    slab("Station pavement", (0, 1.32, -.085), (42, 9, .17), (.09, .107, .128), .34)
    for x in range(-11, 12):
        slab(f"Pavement joint {x}", (x, -2.95, .001), (.014, .47, .002), (.05, .06, .075), .50)
    slab("Street edge", (0, -3.16, -.095), (42, .18, .19), (.18, .205, .22), .29)
    for i, (x, y, w, h) in enumerate(((-12, 11, 7, 12), (-5, 15, 6, 17),
                                     (2, 14, 7, 10), (10, 16, 7, 15))):
        slab(f"Background mass {i}", (x, y, h / 2), (w, 5, h), (.023, .042, .077), .51)

    bpy.ops.object.camera_add(location=(7.2, -15.0, 1.35))
    scene.camera = bpy.context.object
    aim(scene.camera, (-.4, .02, 1.59))
    scene.camera.data.lens = 42
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    if clay:
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.color_type = "SINGLE"
        scene.display.shading.show_cavity = True
    else:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = 24
        scene.cycles.use_denoising = True
        scene.world = bpy.data.worlds.new("Blue hour")
        scene.world.use_nodes = True
        scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (.15, .24, .42, 1)
        scene.world.node_tree.nodes.get("Background").inputs[1].default_value = .32
        light("Cool street wash", (1, -6, 8), (-1, 0, 1), 1450, 8, (.55, .72, 1))
        light("Rail spill", (-5, 3, 7), (-2, 0, 1), 1200, 6, (.32, .56, 1))
        light("Kiosk counter glow", (1.3, -1.0, 2.40), (1.3, -2.1, .9), 43, .9, (1, .49, .20))
        light("Canopy glow", (-3.7, -.7, 2.99), (-3.7, -.35, 0), 87, 1.8, (1, .62, .30))
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    render(Path(__file__).with_name("driver-height.png"))
