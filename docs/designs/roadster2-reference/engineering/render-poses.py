"""Render review views from the built Roadster model, not real hardware cutaways.

Run with Blender: blender -b /path/to/roadster2.blend -P render-poses.py -- /path/to/output
For Blender 4.3, build a temporary copy from assets-src/cars/roadster2/build.py first.
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

dest = Path(sys.argv[sys.argv.index("--") + 1])
dest.mkdir(exist_ok=True, parents=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.render.resolution_x, scene.render.resolution_y = 1200, 638
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False
scene.view_settings.view_transform = "Standard"

style = scene.display.shading
style.light = "STUDIO"
style.studiolight_rotate_z = .42
style.color_type = "MATERIAL"
style.background_type = "WORLD"
style.show_shadows = True
style.show_cavity = True
style.cavity_type = "BOTH"
scene.world = scene.world or bpy.data.worlds.new("Review background")
scene.world.color = (.048, .066, .104)

for mat in bpy.data.materials:
    shader = mat.node_tree and mat.node_tree.nodes.get("Principled BSDF")
    if shader:
        mat.diffuse_color = shader.inputs["Base Color"].default_value
    if mat.name == "roadster_light":
        mat.diffuse_color = (.71, .018, .026, 1)
    if mat.name == "roadster_lamp":
        mat.diffuse_color = (.53, .80, .96, 1)

data = bpy.data.cameras.new("Technical review camera")
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = "ORTHO"

def render(name, location, target, width):
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat("-Z", "Y").to_euler()
    data.ortho_scale = width
    scene.render.filepath = str(dest / f"{name}.png")
    bpy.ops.render.render(write_still=True)

render("road-profile", (9, 0, 1.20), (0, 0, .68), 6.2)
render("rear-stowed", (3.0, -9.2, 2.35), (0, -.4, .67), 5.15)

# Presentation pose only. The original .blend and racing rig are not changed.
wing, blade, rams = (bpy.data.objects[key] for key in ("wing", "wing_blade", "wing_rams"))
up, tilt = .24, math.radians(10)
wing.location.z += up
blade.rotation_euler.x = -tilt
for side, sign in (("l", -1), ("r", 1)):
    bpy.data.objects[f"wing_tip_{side}"].rotation_euler.y = sign * math.radians(24)
dy = -.012 * math.cos(tilt) + .26 * math.sin(tilt) + .08 + up
dz = -.012 * math.sin(tilt) + .26 * math.cos(tilt) - .17 - .05
rams.location.z -= up
rams.rotation_euler.x = math.atan2(dz, dy)
rams.scale.z = math.hypot(dy, dz)
render("rear-raised", (3.0, -9.2, 2.35), (0, -.4, .67), 5.15)
