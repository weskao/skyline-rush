"""Exports a .blend to a raw GLB. Runs inside Blender (invoked by scripts/assets/export-glb.mjs):
  blender --background --factory-startup --python scripts/assets/export_glb.py -- <in.blend> <out.glb> [low]

A master with LOD collections (assets-src/tokyo-bus/SPEC.md) never ships MASTER; the main GLB drops FAR and the
"low" export drops NEAR. A master without them exports whole, as before.
"""
import sys

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
src, dst = args[:2]
lod = args[2] if len(args) > 2 else None
bpy.ops.wm.open_mainfile(filepath=src)
dropped = {"MASTER", "NEAR" if lod == "low" else "FAR"}
for ob in [ob for ob in bpy.data.objects if any(c.name in dropped for c in ob.users_collection)]:
    bpy.data.objects.remove(ob)
# Y-up is the glTF default; animations are exported when present, everything else stays default.
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_yup=True, export_apply=True)
