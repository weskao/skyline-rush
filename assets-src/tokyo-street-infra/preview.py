"""Render the kit lineup on a kerb for comparison with the street-furniture reference board.

blender -b assets-src/tokyo-street-infra/tokyo-street-infra.blend -P assets-src/tokyo-street-infra/preview.py -- [out_dir]
Writes the kit lineup, signal, clay views and a lit curb detail.
"""

from math import radians
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
LINEUP = (  # name, x along the kerb, extra yaw
    ("signal_mast", 0, 0), ("ped_signal", 5.0, 0), ("curve_mirror", 7.0, -25), ("utility_pole", 9.8, 0),
    ("bus_stop_sign", 12.6, 0), ("bus_shelter", 15.4, 0), ("utility_box", 18.6, 0), ("guardrail_w", 21.6, 0),
    ("tactile_pad", 24.6, 0), ("kerb_return_ahead", 26.2, 0),
)


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def slab(name, centre, size, colour):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    obj = bpy.context.object
    obj.name, obj.dimensions = name, size
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = .4
    obj.data.materials.append(material)


def show(root, visible):
    for obj in (root, *root.children_recursive):
        obj.hide_render = not visible


def stage():
    for obj in bpy.data.objects:
        if obj.parent is None and obj.type == "EMPTY":
            show(obj, False)
    for name, x, yaw in LINEUP:
        root = bpy.data.objects[name]
        show(root, True)
        # The kit faces -Y (the camera side), its road side to the left (-X).
        root.rotation_euler.z = radians(yaw)
        root.location = (x, 0, 0)
        for lens in ("red", "amber", "green", "stop", "walk"):
            child = bpy.data.objects.get(f"{name}_{lens}")
            if child:
                show(child, lens not in ("amber", "red", "stop"))  # one legal state: green and walk lit
                child.location, child.rotation_euler = root.location, root.rotation_euler
    slab("Pavement", (13, 3, -.025), (36, 6, .05), (.11, .115, .12))
    slab("Road", (13, -6, -.08), (36, 12, .04), (.03, .033, .04))


def render(path, camera, target, lens, clay):
    scene = bpy.context.scene
    cam = bpy.data.objects.get("Preview camera")
    if cam is None:
        cam = bpy.data.objects.new("Preview camera", bpy.data.cameras.new("Preview camera"))
        scene.collection.objects.link(cam)
    cam.location = camera
    aim(cam, target)
    cam.data.lens = lens
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    scene.render.use_stamp_filename = False  # the PNG text would carry the master's absolute path (public repo)
    scene.render.engine = "BLENDER_WORKBENCH" if clay else "BLENDER_EEVEE"
    if clay:
        scene.display.shading.color_type = "SINGLE"
        scene.display.shading.show_cavity = True
    else:
        world = scene.world or bpy.data.worlds.new("Overcast")
        scene.world = world
        world.use_nodes = True
        background = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
        background.inputs[0].default_value = (.55, .58, .62, 1)
        background.inputs[1].default_value = 1.1
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    out = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else HERE
    stage()
    render(out / "lineup.png", (-9, -17, 6), (11, 0, 3), 24, clay=False)
    render(out / "signal.png", (-3, -9, 4.5), (-2, 0, 4.4), 35, clay=False)
    render(out / "front.png", (13, -32, 3), (13, 0, 3.5), 40, clay=True)
    render(out / "side.png", (-14, 1.5, 3.5), (13, 1.5, 3.5), 45, clay=True)
    for obj in bpy.data.objects:
        if obj.parent is None and obj.type == "EMPTY":
            show(obj, False)
    corner = bpy.data.objects["corner_drain_guard"]
    corner.rotation_euler.z = radians(90)
    corner.location = (13, 0, -.125)
    bpy.data.objects["Road"].location.z = -.145  # Align the road surface with the channel bottom.
    show(corner, True)
    render(out / "corner.png", (16.5, -5.5, 2.8), (13, 0, .4), 36, clay=False)
