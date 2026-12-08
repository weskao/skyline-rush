"""Review renders of the bus master (or of an exported GLB): the reference sheet's views, cutaways and close-ups.

  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-bus/review.py -- <out dir> [file.glb|file.blend]
      [--only name,name] [--view name:px,py,pz:tx,ty,tz[:lens]] [--hide-glass]

Positions are three.js car space (Y up, nose toward -Z), as in SPEC.md. The orthographic views use 87.8 px per metre,
the scale of ref/left.png, so a render lays over its panel. Cutaways clip the camera at the section plane instead of
editing the model; interior views hide the glass (inspection only, the game keeps its window material). `--view` adds
an ad-hoc perspective shot without editing this file.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index("--") + 1:]
out, rest = args[0], args[1:]
source = next((a for a in rest if a.endswith((".glb", ".blend"))), os.path.join(HERE, "tokyo-bus.blend"))
only = set(rest[rest.index("--only") + 1].split(",")) if "--only" in rest else None
PX_PER_M = 87.8


def b(p):
    """three.js car space -> Blender (x, -z, y)."""
    return (p[0], -p[2], p[1])


# name: (camera position, target, ortho width in metres or lens in mm, image size, clip_start or None, interior)
VIEWS = {
    "left": ((-40, 1.75, 0), (0, 1.75, 0), ("ortho", 11.55), (1014, 328), None, False),
    "right": ((40, 1.75, 0), (0, 1.75, 0), ("ortho", 11.55), (1014, 328), None, False),
    "front": ((0, 1.75, -40), (0, 1.75, 0), ("ortho", 5.62), (494, 328), None, False),
    "rear": ((0, 1.75, 40), (0, 1.75, 0), ("ortho", 5.62), (494, 328), None, False),
    "top": ((0, 40, 0), (0, 0, 0), ("ortho", 11.55), (1014, 328), None, False),
    "threequarter": ((-9.5, 4.2, -15.5), (0, 1.5, -0.5), ("lens", 50), (1014, 640), None, False),
    "rear_threequarter": ((8.5, 4.0, 15.0), (0, 1.5, 0.5), ("lens", 50), (1014, 640), None, False),
    # Sections: the camera clips everything between it and the plane.
    "cutaway_longitudinal": ((-40, 1.6, 0), (0, 1.6, 0), ("ortho", 11.55), (2028, 656), 40.0, True),
    "floor_plan": ((0, 40, 0), (0, 0, 0), ("ortho", 11.55), (2028, 656), 40 - 2.55, True),
    "cross_section_rear": ((0, 1.6, 40), (0, 1.6, 0), ("ortho", 3.2), (988, 1000), 40 - 3.6, True),
    # Interior and close-ups (perspective).
    "driver": ((-0.15, 1.75, -3.15), (0.75, 1.25, -4.70), ("lens", 24), (1280, 800), None, True),
    "front_entry": ((-0.25, 1.65, -2.30), (-1.05, 0.95, -3.95), ("lens", 24), (1280, 800), None, True),
    "middle_door": ((0.70, 1.55, -0.30), (-1.05, 0.90, 1.55), ("lens", 24), (1280, 800), None, True),
    "cabin_forward": ((0.0, 1.65, 4.55), (0.0, 1.35, -4.5), ("lens", 22), (1280, 800), None, True),
    "cabin_back": ((0.0, 1.70, -3.30), (0.0, 1.30, 5.0), ("lens", 22), (1280, 800), None, True),
    "seats": ((0.05, 1.45, 0.85), (0.80, 0.85, 2.60), ("lens", 28), (1280, 800), None, True),
    "wheel": ((-3.0, 0.75, -0.9), (-1.2, 0.5, -2.36), ("lens", 40), (1280, 800), None, False),
    "roof": ((-3.6, 5.6, 2.2), (0.0, 3.05, -0.5), ("lens", 40), (1280, 800), None, False),
    "front_lamps": ((-1.7, 1.0, -7.6), (-0.85, 0.65, -5.0), ("lens", 50), (1280, 800), None, False),
    "rear_lamps": ((1.7, 1.2, 7.6), (0.95, 1.15, 5.0), ("lens", 50), (1280, 800), None, False),
    "destination_front": ((0.0, 2.72, -7.2), (0.0, 2.72, -5.0), ("lens", 50), (1280, 600), None, False),
    "destination_rear": ((0.0, 2.62, 7.0), (0.0, 2.62, 5.0), ("lens", 50), (1280, 600), None, False),
    "destination_side": ((-4.6, 2.3, -3.6), (-1.25, 2.3, -3.6), ("lens", 50), (1280, 600), None, False),
}
for spec in [rest[i + 1] for i, a in enumerate(rest) if a == "--view"]:
    name, pos, target, *lens = spec.split(":")
    VIEWS[name] = (tuple(map(float, pos.split(","))), tuple(map(float, target.split(","))),
                   ("lens", float(lens[0]) if lens else 35), (1280, 800), None, "--hide-glass" in rest)

if source.endswith(".glb"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)
else:
    bpy.ops.wm.open_mainfile(filepath=source)
scene = bpy.context.scene
try:
    scene.render.engine = "BLENDER_EEVEE"
except TypeError:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("review")
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.62, 0.63, 0.66, 1)
bg.inputs[1].default_value = 1.0
scene.world = world
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(50), 0, math.radians(-140))
scene.collection.objects.link(sun)
cabin_lights = []
for z in (-3.0, 0.0, 3.0):   # inspection fill for interior views only, hidden otherwise
    lamp = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "POINT"))
    lamp.data.energy, lamp.data.shadow_soft_size = 40.0, 0.6
    lamp.location = b((0, 2.3, z))
    scene.collection.objects.link(lamp)
    cabin_lights.append(lamp)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
glass = [ob for ob in scene.objects if ob.type == "MESH" and any(
    s.material and s.material.name.startswith("bus_glass") for s in ob.material_slots)]

for name, (pos, target, (kind, value), size, clip, interior) in VIEWS.items():
    if only and name not in only:
        continue
    for ob in glass:
        ob.hide_render = interior
    for lamp in cabin_lights:
        lamp.hide_render = not interior
    cam.location = b(pos)
    look = Vector(b(target)) - Vector(b(pos))
    cam.rotation_euler = (0, 0, -math.pi / 2) if name in ("top", "floor_plan") else look.to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO" if kind == "ortho" else "PERSP"
    if kind == "ortho":
        cam.data.ortho_scale = value
    else:
        cam.data.lens = value
    cam.data.clip_start = clip if clip else 0.05
    cam.data.clip_end = 200
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)
print("TOKYO_BUS_REVIEW " + out)
