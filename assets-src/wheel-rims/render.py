"""Offline studio review of exported glTF files. No changes to the game material."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector

folder, *names = sys.argv[sys.argv.index('--')+1:]
folder = Path(folder).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 3
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 420
scene.render.film_transparent = True
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.065, .065, .065)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'PERSP'
def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
for pos, power, x, y in [((-.85,-3,1.1),34,1.2,.25), ((-2,-3,3),130,3,1), ((3,-2,1),64,1,3),
                          ((-1,-1,-3),40,2,.6), ((0,1,2),100,2,1)]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    light = bpy.context.object
    light.data.shape = 'RECTANGLE'
    light.data.energy, light.data.size, light.data.size_y = power, x, y
    aim(light,(0,0,0))
for name in names:
    bpy.ops.import_scene.gltf(filepath=str(folder/(name+'.glb')))
    obj = bpy.data.objects['rim_finish']
    assert obj.type == 'MESH' and len(obj.data.materials) == 1
    for view, location, span in [('front',(0,-6,0),2.15), ('side',(4,-6,1.3),2.5), ('thumb',(3.1,-8,1.1),2.8)]:
        cam.location = Vector(location).normalized() * 3.4
        cam.data.lens = 36 * 3.4 / span
        aim(cam,(0,0 if view == 'front' else .17,0))
        scene.render.filepath = str(folder/(view+'-'+name+'.png'))
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj,do_unlink=True)
