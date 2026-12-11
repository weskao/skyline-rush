"""Side-by-side check of the Riftfin T2 game master against its matte-gray references (../matte-gray/01-07): renders
riftfin-t2.blend from each reference's estimated camera in a plain gray studio and writes `pair_NN.png` (reference
left, model right) plus `sheet.png` (all seven rows). Nothing is saved back to the master.

Run from the repo root (output folder is git-ignored; default .artifacts/riftfin-compare):
  "$BLENDER_BIN" --background --factory-startup --python assets-src/cars/riftfin-t2/compare/render_compare.py -- [out_dir] [blend]

The cameras are estimates of concept renders (the references are not measured drawings): compare shapes, not pixels.
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(args[0]) if args else os.path.join(REPO, ".artifacts", "riftfin-compare")
BLEND = os.path.abspath(args[1]) if len(args) > 1 else os.path.join(HERE, "..", "riftfin-t2.blend")
W, H = 836, 470                                   # half of the 1672 x 941 references
# Blender game frame: X right, Y forward (nose), Z up, ground 0. name: (reference, camera, target, lens mm, up axis)
VIEWS = (
    ("01", "01-front-straight", (0, 11.0, .95), (0, 0, .66), 82, "Z"),
    ("02", "02-rear-straight", (0, -11.0, .95), (0, 0, .70), 76, "Z"),
    ("03", "03-left-profile", (14.5, 0, .80), (0, 0, .66), 90, "Z"),
    ("04", "04-top", (0, 0, 17.5), (0, 0, 0), 100, "X"),
    ("05", "05-front-quarter", (-4.3, 5.6, 1.05), (.25, .1, .62), 52, "Z"),
    ("06", "06-rear-quarter", (4.3, -5.6, 1.25), (-.25, -.1, .62), 52, "Z"),
    ("07", "07-wheel-and-tire", (4.6, 3.3, .70), (1.03, 1.49, .46), 80, "Z"),   # front-right wheel alone
)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
for ob in [o for o in scene.objects if o.type in {"CAMERA", "LIGHT"}]:
    bpy.data.objects.remove(ob)


def look(ob, target, up="Z"):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler() if up == "Z" else (0, 0, 1.5707963)   # top view: nose to the right, as reference 04


def area(location, target, size, energy):
    light = bpy.data.lights.new("studio", "AREA"); light.size = size; light.energy = energy
    ob = bpy.data.objects.new("studio", light); ob.location = location
    scene.collection.objects.link(ob); look(ob, target)


floor = bpy.data.meshes.new("floor")
floor.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
mat = bpy.data.materials.new("floor"); mat.use_nodes = True
bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Base Color"].default_value = (.42, .42, .43, 1); bsdf.inputs["Roughness"].default_value = .9
floor.materials.append(mat)
scene.collection.objects.link(bpy.data.objects.new("floor", floor))
world = bpy.data.worlds.new("studio"); world.use_nodes = True; scene.world = world
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = (.55, .55, .56, 1); bg.inputs["Strength"].default_value = .45
area((0, 0, 9), (0, 0, 0), 9, 330)
area((-7, 6, 5), (0, 0, .6), 6, 190)
area((7, -6, 5), (0, 0, .6), 6, 190)

scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    scene.cycles.device = "GPU"
except (TypeError, KeyError):
    pass
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = W, H, 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "Standard"
cam = bpy.data.objects.new("compare", bpy.data.cameras.new("compare"))
scene.collection.objects.link(cam); scene.camera = cam
os.makedirs(OUT, exist_ok=True)


def pixels(path, size=None):
    image = bpy.data.images.load(path)
    if size:
        image.scale(*size)
    px = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32); image.pixels.foreach_get(px)
    px = px.reshape(image.size[1], image.size[0], 4).copy(); bpy.data.images.remove(image)
    return px


def save(px, path):
    image = bpy.data.images.new("out", px.shape[1], px.shape[0], alpha=True)
    image.pixels.foreach_set(px.ravel()); image.filepath_raw = path; image.file_format = "PNG"; image.save()
    bpy.data.images.remove(image)


rows = []
for tag, ref, location, target, lens, up in VIEWS:
    cam.location = location; cam.data.lens = lens; look(cam, target, up)
    alone = tag == "07"                              # the wheel reference shows one wheel off the car
    for ob in scene.objects:
        if ob.type == "MESH" and ob.name != "floor":
            ob.hide_render = alone and not ob.name.startswith("wheel_fr")
    shot = os.path.join(OUT, f"model_{tag}.png")
    scene.render.filepath = shot
    bpy.ops.render.render(write_still=True)
    pair = np.concatenate([pixels(os.path.join(HERE, "..", "matte-gray", ref + ".png"), (W, H)), pixels(shot)], axis=1)
    save(pair, os.path.join(OUT, f"pair_{tag}.png"))
    rows.append(pair)
save(np.concatenate(rows[::-1], axis=0), os.path.join(OUT, "sheet.png"))   # image rows run bottom-up
print("RIFTFIN_COMPARE", os.path.join(OUT, "sheet.png"))
