"""Renders the Riftfin T2 Garage art from the game master (riftfin-t2.blend, built by ../build.py): the smoothed body in
its Matte Gray paint, smoked glass, polished metal rims and rubber tyres, so the cards show the car the Garage draws. The whole rig
is turned nose to +X and scaled to the Crimson GT's length, so the GT's card and picker rigs
(assets-src/cars/crimson-gt/card/) apply with their axes swapped. Nothing is saved back.

  blender -b --factory-startup --python assets-src/cars/riftfin-t2/card/render_cards.py -- card <card.png>
  blender -b --factory-startup --python assets-src/cars/riftfin-t2/card/render_cards.py -- picker <picker.png>

Encode as the GT's art was (3x of the 320x170 paint card and the 144x66 picker slot):
  cwebp -q 90 <card.png> -o public/feature-assets/garage-public/paint-cards/matte-gray@3x.webp
  magick <picker.png> -trim -resize 424x190 -background none -gravity center -extent 432x198 <trim.png>
  cwebp -q 90 -alpha_q 100 -exact <trim.png> -o public/feature-assets/garage-public/car-picker/riftfin-t2@3x.webp
"""
import glob
import math
import time
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
LENGTH = 4.6  # metres: the Crimson GT's length, so its rigs frame this car the same way

T0 = time.time()
mode, out, *master = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.open_mainfile(filepath=master[0] if master else os.path.join(HERE, "..", "riftfin-t2.blend"))
scene = bpy.context.scene
for ob in [o for o in scene.objects if o.type in {"CAMERA", "LIGHT"}]:
    bpy.data.objects.remove(ob)

# Game frame (X right, Y forward, Z up, ground 0) -> card frame (nose +X), at the GT's length.
meshes = [o for o in scene.objects if o.type == "MESH"]
corners = np.array([o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box])
lo, hi = corners.min(0), corners.max(0)
scale = LENGTH / (hi[1] - lo[1])
# The card shows the left flank nose-left like the other paint cards: mirrored so the scan's cleaner right side stands in.
mirror = -1 if mode == "card" else 1
place = (Matrix.Diagonal((scale, mirror * scale, scale, 1)) @ Matrix.Rotation(-math.pi / 2, 4, "Z")
         @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
for ob in [o for o in scene.objects if o.parent is None]:
    ob.matrix_world = place @ ob.matrix_world
print("CAR", len(meshes), "meshes, scale", round(scale, 3), "size", np.round((hi - lo) * scale, 3), f"{time.time() - T0:.0f}s")


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def camera(location, target, lens):
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cam.location = location
    cam.data.lens = lens
    scene.collection.objects.link(cam)
    look_at(cam, target)
    scene.camera = cam


def area(name, location, target, size, energy, color):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = energy
    light.color = color
    obj = bpy.data.objects.new(name, light)
    obj.location = location
    scene.collection.objects.link(obj)
    look_at(obj, target)


world = bpy.data.worlds.new("world")
world.use_nodes = True
background = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
scene.world = world
scene.render.engine = "CYCLES"
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
try:  # GPU when there is one; the render is the same either way
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    scene.cycles.device = "GPU"
except (TypeError, KeyError):
    pass

if mode == "card":
    # The paint collection's composition (GT card, axes swapped: front three-quarter close-up on the dark showroom
    # blue, overhead strip for the streak along the hood, cool rim from behind), in the master's Matte Gray paint.
    # Pulled back from the GT's close-up: closer in, the scan's vent edges stay soft.
    camera((6.4, 4.2, 1.8), (1.0, 0.35, 0.62), 62)
    background.inputs["Color"].default_value = (0.006, 0.02, 0.05, 1)
    area("strip", (2.4, 1.2, 3.2), (0.8, 0.3, 0.6), (0.5, 7.0), 350, (1.0, 0.96, 0.92))
    area("fill", (4.5, 5.0, 1.6), (1.2, 0.6, 0.6), (3.0, 2.0), 150, (0.85, 0.92, 1.0))
    area("rim", (-3.5, -2.5, 2.4), (0.5, 0.0, 0.7), (4.0, 1.0), 700, (0.25, 0.6, 1.0))
    floor_mesh = bpy.data.meshes.new("floor")
    s = 30
    floor_mesh.from_pydata([(-s, -s, 0.0), (s, -s, 0.0), (s, s, 0.0), (-s, s, 0.0)], [], [(0, 1, 2, 3)])
    floor_mat = bpy.data.materials.new("floor")
    floor_mat.use_nodes = True
    bsdf = next(n for n in floor_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.004, 0.012, 0.03, 1)
    bsdf.inputs["Roughness"].default_value = 0.22
    floor_mesh.materials.append(floor_mat)
    scene.collection.objects.link(bpy.data.objects.new("floor", floor_mesh))
    scene.cycles.samples = 400
    scene.render.resolution_x, scene.render.resolution_y = 960, 510
    scene.render.film_transparent = False
else:
    # The car picker's: front three-quarter of the right flank, nose to the right, studio HDRI, transparent.
    camera((4.2, -10.5, 2.9), (0.25, 0.0, 0.48), 50)  # GT's 85 mm clips this taller, wider-wheeled body
    env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(glob.glob(os.path.join(os.path.dirname(bpy.app.binary_path), "..", "Resources", "*",
                                                            "datafiles", "studiolights", "world", "studio.exr"))[0])
    background.inputs["Strength"].default_value = 2.2
    world.node_tree.links.new(env.outputs["Color"], background.inputs["Color"])
    scene.cycles.samples = 256
    scene.render.resolution_x, scene.render.resolution_y = 1500, 690
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    if mode != "picker":  # any other mode: a quick look-down to check orientation
        camera((0.0, 0.0, 30.0), (0.0, 0.0, 0.0), 50)
        scene.cycles.samples = 16

scene.render.filepath = out
bpy.ops.render.render(write_still=True)
print("RENDERED", mode, out, f"{time.time() - T0:.0f}s")
