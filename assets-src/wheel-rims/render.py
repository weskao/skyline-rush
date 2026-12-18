"""Offline studio review of exported glTF files. No changes to the game material."""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

folder, *args = sys.argv[sys.argv.index('--')+1:]
thumb_only = '--thumb-only' in args
no_denoise = '--no-denoise' in args
names = [arg for arg in args if arg not in {'--thumb-only', '--no-denoise'}]
folder = Path(folder).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = not no_denoise
scene.render.film_transparent = True
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio')
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'PERSP'


def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


# The review lights are identical for all products, including the unchanged bridge.
# Only its existing 216 px card uses the original softer lights and render settings.
studio = [((-1.2,-3,1.5),74,2.8,.28), ((-2,-1,3),95,3,1), ((2.5,-2,.75),94,.42,3),
          ((-1,-1,-3),35,2,.35), ((0,1,2),90,2,1), ((.7,-3,-.75),18,.23,2)]
bridge_card = [((-.85,-3,1.1),34,1.2,.25), ((-2,-3,3),130,3,1), ((3,-2,1),64,1,3),
               ((-1,-1,-3),40,2,.6), ((0,1,2),100,2,1)]
lights = []
for _ in studio:
    bpy.ops.object.light_add(type='AREA')
    light = bpy.context.object
    light.data.shape = 'RECTANGLE'
    lights.append(light)


def illuminate(card):
    rig = bridge_card if card else studio
    scene.cycles.samples = 32 if no_denoise else 3 if card else 6
    scene.render.resolution_x = scene.render.resolution_y = 420 if card else 480
    scene.world.color = (.065,)*3 if card else (.038,)*3
    for i, light in enumerate(lights):
        light.hide_render = i >= len(rig)
        if not light.hide_render:
            light.location, light.data.energy, light.data.size, light.data.size_y = rig[i]
            aim(light,(0,0,0))


for name in names:
    bpy.ops.import_scene.gltf(filepath=str(folder/(name+'.glb')))
    obj = bpy.data.objects['rim_finish']
    assert obj.type == 'MESH' and len(obj.data.materials) == 1
    for view, location, span in [('front',(0,-6,0),2.15), ('side',(4,-6,1.3),2.5), ('thumb',(0,-6,0),2.8)]:
        if thumb_only and view != 'thumb':
            continue
        illuminate(name == 'bridge-5' and view == 'thumb')
        cam.location = Vector(location).normalized() * 3.4
        cam.data.type = 'ORTHO' if view == 'thumb' else 'PERSP'
        cam.data.ortho_scale = span
        cam.data.lens = 36 * 3.4 / span
        aim(cam,(0,.17 if view == 'side' else 0,0))
        scene.render.filepath = str(folder/(view+'-'+name+'.png'))
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj,do_unlink=True)
