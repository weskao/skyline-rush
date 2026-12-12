"""Check that visible geometry and wet-film coordinates in Blender come from the game."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
expected=run_path(str(here/"build-runtime-pavement.py"))["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="monsoon-runtime-pavement.blend"]
key=lambda obj:(obj["runtime_kind"],obj["runtime_from_m"],obj["runtime_to_m"])
lookup={key(obj):obj for obj in parts}
assert len(parts)==len(lookup)==len(expected)
for row in expected:
    obj=lookup[row["kind"],row["from"],row["to"]]
    mesh=obj.data
    pts,inds=row["points"],row["faces"]
    assert len(mesh.vertices)==len(pts)//3 and len(mesh.polygons)==len(inds)//3
    for i, vert in enumerate(mesh.vertices):
        x,y,z=pts[3*i:3*i+3]
        assert (obj.matrix_world@vert.co-Vector((x,-z,y))).length<.001
    assert all(tuple(face.vertices)==tuple(inds[3*i:3*i+3]) for i,face in enumerate(mesh.polygons))
    if row["uv"]:
        layer=mesh.uv_layers["RaceWetFilmUV"]
        for loop in mesh.loops:
            a=row["uv"][loop.vertex_index*2:loop.vertex_index*2+2]
            assert max(abs(a[i]-layer.data[loop.index].uv[i]) for i in range(2))<.001
assert len({obj.data.materials[0] for obj in parts})==2
for guide in (o for o in scene.objects if o.get("atlas_kind") in {"road", "air_deck", "air_corridor"}):
    assert guide.hide_render and guide.display_type=="WIRE"
print(f"Verified {len(parts)} actual pavement/deck meshes and their material/UV grouping.")
