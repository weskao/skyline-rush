"""Review renders of the bus master (or of an exported GLB) from the reference sheet's six views.

  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-bus/review.py -- <out dir> [file.glb]

The orthographic views use 87.8 px per metre, the scale of ref/left.png, so a render lays over its panel.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index("--") + 1:]
out, glb = args[0], (args[1] if len(args) > 1 else None)
PX_PER_M = 87.8

if glb:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb)
else:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "tokyo-bus.blend"))
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = False
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("review")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.63, 0.66, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
scene.world = world
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(50), 0, math.radians(-140))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam

# name: (camera position, target, orthographic width in metres or None, image size). The bus nose is Blender +Y.
VIEWS = {
    "left": ((-40, 0, 1.75), (0, 0, 1.75), 11.55, (1014, 328)),
    "right": ((40, 0, 1.75), (0, 0, 1.75), 11.55, (1014, 328)),
    "front": ((0, 40, 1.75), (0, 0, 1.75), 5.62, (494, 328)),
    "rear": ((0, -40, 1.75), (0, 0, 1.75), 5.62, (494, 328)),
    "top": ((0, 0, 40), (0, 0, 0), 11.55, (1014, 328)),
    "threequarter": ((-9.5, 15.5, 4.2), (0, 0.5, 1.5), None, (1014, 640)),
}
for name, (pos, target, ortho, size) in VIEWS.items():
    cam.location = pos
    look = Vector(target) - Vector(pos)
    cam.rotation_euler = (0, 0, -math.pi / 2) if name == "top" else look.to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO" if ortho else "PERSP"
    if ortho:
        cam.data.ortho_scale = ortho
    else:
        cam.data.lens = 50
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)
print("TOKYO_BUS_REVIEW " + out)
