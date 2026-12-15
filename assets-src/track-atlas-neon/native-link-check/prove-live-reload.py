"""Use only a throwaway copy of both source libraries and linked layout."""
import bpy,json,sys
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
repo=Path(args[0]).resolve()
assert repo.is_relative_to('/tmp') and repo.name.startswith('neon-link-mutation-proof-'),repo
kit_path=repo/'assets-src/neon-city/neon-city.blend'
layout=repo/'assets-src/track-atlas-neon/neon-downtown-route-layout.blend'
assert kit_path.resolve().is_relative_to(repo) and kit_path.stat().st_nlink==1,kit_path
assert layout.resolve().is_relative_to(repo),layout
piece='traffic_light_lod0'
bpy.ops.wm.open_mainfile(filepath=str(layout))
before=[o for o in bpy.context.scene.objects if o.get('kit_piece')==piece]
assert before and all(o.data.library for o in before)
raw_before=before[0].data.vertices[0].co.x
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(kit_path),link=False) as (f,t):
 t.scenes=list(f.scenes)
 authored=t.scenes
assert len(authored)==1 and bpy.data.meshes[piece]
m=bpy.data.meshes[piece];m.vertices[0].co.x+=.125
bpy.data.libraries.write(str(kit_path),{authored[0]},path_remap='RELATIVE',compress=False)
bpy.ops.wm.open_mainfile(filepath=str(layout))
after=[o for o in bpy.context.scene.objects if o.get('kit_piece')==piece]
raw_after=after[0].data.vertices[0].co.x
assert abs(raw_after-raw_before-.125)<1e-5 and all(abs(o.data.vertices[0].co.x-raw_after)<1e-6 for o in after)
print('NEON_TRUE_LINK_RELOAD',json.dumps({'piece':piece,'observedNativeDeltaMetres':raw_after-raw_before,'affectedOnlyThrowawayLiveInstances':len(after)}))
