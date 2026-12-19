"""Run after promote-photo-trim.py. Preserve the baked shell, rig, wheels and KTX2 buffers."""
import os
import runpy
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy

here = Path(__file__).resolve().parent
trim = runpy.run_path(str(here / "promote-photo-trim.py"))
from roadster_headlamps import build_corner_lamps

target = Path(os.environ.get("ROADSTER_GLB_DIR", here.parents[2] / "public/models/cars/roadster2"))
source = here / "roadster2.blend"
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(source)) as (library, loaded):
    loaded.scenes = library.scenes
scene, = loaded.scenes
bpy.context.window.scene = scene
old = scene.collection.children.get("CORNER_LAMPS")
if old:
    expected = {"r2_surround", "r2_cover", "r2_seam", "r2_optics", "r2_led"}
    assert set(old.objects.keys()) == expected and not old.children, "Unexpected objects in CORNER_LAMPS"
    for obj in list(old.objects):
        assert obj.data.users == 1 and len(obj.users_collection) == 1, "Shared lamp mesh"
        material = obj.data.materials[0]
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)
        if not material.users:
            bpy.data.materials.remove(material)
    bpy.data.collections.remove(old)
lamps = bpy.data.collections.new("CORNER_LAMPS")
scene.collection.children.link(lamps)
bpy.context.view_layer.update()
build_corner_lamps(lamps, scene.objects["body"])
bpy.context.view_layer.update()
for obj in scene.objects:
    obj.select_set(obj.name in lamps.objects)
with TemporaryDirectory() as temp:
    raw, packed = (Path(temp) / name for name in ("lamps.glb", "packed.glb"))
    bpy.ops.export_scene.gltf(filepath=str(raw), use_selection=True, export_format="GLB")
    subprocess.run(["node", str(here / "build/pack-photo-trim.mjs"), raw, packed], check=True)
    parts, extra = trim["read_glb"](packed)
    names = set(lamps.objects.keys())
    assert {n["name"] for n in parts["nodes"]} == names
    for file in ("roadster2.glb", "roadster2-low.glb"):
        trim["append_trim"](target / file, parts, extra, replace_family="corner-lamps", additions=names)
lamps.objects["r2_cover"].hide_set(True)
lamps.objects["r2_cover"].hide_render = True
bpy.data.libraries.write(os.environ.get("ROADSTER_BLEND_OUT", str(source)), {scene}, compress=False)
