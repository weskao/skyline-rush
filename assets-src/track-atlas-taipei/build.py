"""Run from repository root: blender -b -t 2 --python assets-src/track-atlas-taipei/build.py -- MAP [PREVIEW.PNG]."""
import bpy
from mathutils import Vector
from pathlib import Path
import sys, importlib.util

base=Path(__file__).resolve().parents[2]
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['taipei']
name=args[0]
if name not in ('taipei','alpine','coastal','cosmic'):
    raise ValueError(name)
dest=base/'assets-src'/('track-atlas-'+name)
public=base/'public'/'models'/('track-atlas-'+name)
public.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(Path(__file__).parent))
from mesh import Kit, material
spec=importlib.util.spec_from_file_location('atlas_panels',dest/'objects.py')
panels=importlib.util.module_from_spec(spec)
spec.loader.exec_module(panels)
bpy.ops.wm.read_factory_settings(use_empty=True)
mats=(material('Atlas solids (corner colour)',False,None),
      material('Atlas lit fittings (corner colour)',True,panels.EMISSION))
objects=[]
for i,(label,build) in enumerate(panels.PANELS):
    k=Kit();build(k)
    objects.append(k.realize(f'station_{i}',label,mats))
for o in objects: o.select_set(True)
out=public/f'track-atlas-{name}.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_extras=True,
    export_yup=True,export_texcoords=False,export_all_vertex_colors=False,export_vertex_color='ACTIVE')
# Geometry exports at local origins; space pieces in the editable source for inspection.
for i,o in enumerate(objects): o.location=((-14 if i%2==0 else 14),(-8 if i//2==0 else 8),0)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=objects[0]; objects[0].select_set(True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/(f'track-atlas-{name}.blend')))
if len(args)>1:
    scene=bpy.context.scene
    scene.render.engine='BLENDER_WORKBENCH'
    scene.display.shading.light='STUDIO'
    scene.display.shading.color_type='VERTEX'
    scene.display.shading.show_shadows=True
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    scene.display.shading.show_specular_highlight=True
    scene.view_settings.view_transform='Standard'
    scene.view_settings.exposure=.8
    scene.render.resolution_x=1150;scene.render.resolution_y=840;scene.render.resolution_percentage=100
    cd=bpy.data.cameras.new('Review Camera')
    cam=bpy.data.objects.new('Review Camera',cd); scene.collection.objects.link(cam)
    scene.camera=cam; cd.type='ORTHO';cd.ortho_scale=56
    cam.location=(16,-36,39)
    cam.rotation_euler=(Vector((0,0,2))-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(Path(args[1]).resolve())
    bpy.ops.render.render(write_still=True)
