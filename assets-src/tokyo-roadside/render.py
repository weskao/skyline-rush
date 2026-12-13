"""Review renders of the roadside blocks: High and Medium lineups seen from the street.

blender -b assets-src/tokyo-roadside/tokyo-roadside.blend -P assets-src/tokyo-roadside/render.py
"""

from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE / "review"
OUT.mkdir(exist_ok=True)
scene = bpy.context.scene
nodes = {obj.name: obj for obj in bpy.data.collections["EXPORT"].objects if obj.type == "EMPTY"}
for obj in bpy.data.collections["EXPORT"].objects:
    obj.hide_render = True


def lineup(suffix, y):
    for index, name in enumerate(n for n in nodes if n.endswith("_medium") == bool(suffix)):
        mesh = next(child for child in nodes[name].children)
        copy = mesh.copy()
        copy.parent = None
        copy.location = (index * 19 - 38, y, 0)
        copy.hide_render = False
        scene.collection.objects.link(copy)


def shoot(name, eye, target, lens=30, res=(1800, 700)):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    cam.data.lens = lens
    scene.collection.objects.link(cam)
    cam.location = eye
    cam.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = str(OUT / f"{name}.png")
    bpy.ops.render.render(write_still=True)


scene.render.engine = "BLENDER_WORKBENCH"
scene.render.use_stamp_filename = False  # keeps the local .blend path out of the PNG metadata (public repo)
shading = scene.display.shading
shading.light = "STUDIO"
shading.color_type = "VERTEX"
shading.show_shadows = True
shading.show_cavity = True
lineup("", 0)
lineup("_medium", 80)
shoot("lineup_high", (-14, -46, 9), (-6, 0, 6))
shoot("lineup_high_left", (-44, -40, 7), (-34, 0, 6), lens=35, res=(1400, 800))
shoot("lineup_medium", (-14, 34, 9), (-6, 80, 6))
