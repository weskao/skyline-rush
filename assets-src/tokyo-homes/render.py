"""Review renders of the homes kit: a lineup of every node and a back-street vignette laid out like the reference alley.

Plain grey boxes stand in for agent D's AC units and agent C's poles (proxies, never shipped).
blender -b assets-src/tokyo-homes/tokyo-homes.blend -P assets-src/tokyo-homes/render.py
"""

from math import radians
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE / "review"
OUT.mkdir(exist_ok=True)
scene = bpy.context.scene
nodes = {obj.name: obj for obj in bpy.data.collections["EXPORT"].objects}
for obj in nodes.values():
    obj.hide_render = True


def place(name, x, y, yaw=0, scale=1.0):
    copy = nodes[name].copy()
    copy.location = (x, y, 0)
    copy.rotation_euler = (0, 0, radians(yaw))
    copy.scale = (scale,) * 3
    copy.hide_render = False
    scene.collection.objects.link(copy)
    return copy


def proxy(x, y, z, size, color=(.55, .55, .55, 1)):
    bpy.ops.mesh.primitive_cube_add(location=(x, y, z))
    cube = bpy.context.active_object
    cube.scale = [s / 2 for s in size]
    cube.color = color


def shoot(name, eye, target, lens=35, res=(1600, 900)):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    cam = bpy.data.objects.new(name, cam_data)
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
scene.display.shading.background_type = "VIEWPORT"
scene.world = scene.world or bpy.data.worlds.new("World")
scene.world.color = (.62, .7, .78)
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -.005))
bpy.context.active_object.color = (.32, .32, .3, 1)

# 1. Lineup: every node, high above medium.
x = 0
for name in ["home_kominka", "home_flat", "home_shed", "home_apartment"]:
    place(name, x, 0)
    place(name + "_medium", x, 16)
    x += 16
for name in ["wall_block", "wall_board", "wall_gate", "garden_pine", "garden_maple", "garden_hedge", "alley_lane"]:
    place(name, -14 + 9 * ["wall_block", "wall_board", "wall_gate", "garden_pine", "garden_maple", "garden_hedge", "alley_lane"].index(name), -16)
shoot("lineup_threequarter", (-20, -60, 34), (26, 2, 2), lens=30, res=(1800, 1000))
for obj in list(scene.collection.objects):
    if obj.type == "MESH" and obj.name not in nodes and obj.data.name in nodes:
        bpy.data.objects.remove(obj)

# 2. Vignette: a 3.2 m lane between two rows of lots, walls, gates and gardens at the lane edge.
for i in range(3):
    place("alley_lane", 0, -12 + i * 12)
for side, row in ((-1, ["home_kominka", "home_flat", "home_shed"]), (1, ["home_shed", "home_kominka", "home_apartment"])):
    for i, name in enumerate(row):
        y = -10 + i * 10
        place(name, side * 7.4, y, yaw=-90 * side)
        place("wall_block" if i != 1 else "wall_board", side * 2.1, y - 2.2, yaw=90)
        place("wall_gate", side * 2.1, y + 2.4, yaw=90)
        place(["garden_pine", "garden_maple", "garden_hedge"][(i + (side > 0)) % 3], side * 3.4, y - 2.6, scale=.9)
        proxy(side * 3.2, y + 3.6, .3, (.8, .34, .6))   # D: outdoor AC unit
    proxy(side * 1.9, -4, 4.5, (.3, .3, 9))              # C: utility pole
shoot("alley_eye", (0, -26, 1.6), (0, 10, 2.6), lens=28)
shoot("alley_aerial", (28, -34, 30), (0, 0, 2), lens=35)
