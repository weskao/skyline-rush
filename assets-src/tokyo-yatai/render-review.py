"""Render the two carts in fixed viewpoints. Run in background Blender.

blender -b --factory-startup --python-exit-code 1 --python assets-src/tokyo-yatai/render-review.py -- <master.blend> <out>
"""

from pathlib import Path
import sys

import bpy
from mathutils import Vector


VIEWS = {
    "front": ((0, -7, 0), 1.25, 4.55),
    "rear": ((0, 7, 0), 1.25, 4.55),
    "rear-three-quarter": ((-4.4, 6.7, 2.55), 1.25, 4.75),
    "left": ((-7, 0, 0), 1.25, 4.55),
    "right": ((7, 0, 0), 1.25, 4.55),
    "three-quarter": ((-5, -7, 3.55), 1.27, 4.9),
    "interior": ((-2.8, -5.5, .78), 1.02, 2.70),
    "underbody": ((-3.6, -4.9, -3.4), .39, 3.50),
}


def aim(obj, location, target):
    obj.location = location
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(scene, name, location, power, size, color):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.shape, data.size, data.color = power, "DISK", size, color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    aim(obj, location, (0, 0, 1))


def render(master, output):
    bpy.ops.wm.open_mainfile(filepath=str(master.resolve()))
    output.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    kit = tuple(bpy.data.collections["EXPORT"].objects)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 6
    scene.render.resolution_x, scene.render.resolution_y = 840, 600
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.world = bpy.data.worlds.new("Review ambient")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.31, .35, .41, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .48
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = .5
    light(scene, "Key", (-3.5, -4.5, 6), 1100, 4.5, (1, .90, .77))
    light(scene, "Fill", (4.5, -3.0, 3), 700, 5, (.82, .90, 1))
    light(scene, "Rim", (1.5, 4, 5), 1350, 4, (1, .90, .80))
    light(scene, "Underfill", (-1, -3, -3), 180, 3, (.85, .90, 1))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.007))
    floor = bpy.context.object
    mat = bpy.data.materials.new("Review floor")
    mat.diffuse_color = (.225, .245, .27, 1)
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = mat.diffuse_color
    floor.data.materials.append(mat)
    data = bpy.data.cameras.new("Review camera")
    camera = bpy.data.objects.new("Review camera", data)
    scene.collection.objects.link(camera)
    scene.camera, data.type = camera, "ORTHO"
    for kind, scale in (("ramen", 1), ("oden", .84)):
        node = bpy.data.objects[f"yatai_{kind}"]
        visible = {node, *node.children_recursive}
        for part in kit:
            part.hide_render = part not in visible
        for view, (offset, height, width) in VIEWS.items():
            target = Vector((0, -.11, height if kind == "ramen" else height * .87))
            aim(camera, target + Vector(offset), target)
            data.ortho_scale = width * scale
            floor.hide_render = view == "underbody"
            scene.render.filepath = str((output / f"{kind}-{view}.png").resolve())
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    render(*(Path(arg) for arg in sys.argv[sys.argv.index("--") + 1:]))
