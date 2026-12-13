"""Check every exact bridge mesh and linked placement in the native Frostbite atlas."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
helpers=run_path(str(here/"build-runtime-shortcuts.py"))
data=helpers["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="frostbite-runtime-shortcuts.blend"]
indexed={(o["runtime_key"],o["runtime_instance"]):o for o in parts}
assert len(parts)==len(indexed)==sum(len(row["matrices"]) for row in data)
assert len({obj.data for obj in parts})==len(data)
for row in data:
    key=row["key"]
    objects=[indexed[key,i] for i in range(len(row["matrices"]))]
    mesh=objects[0].data
    coords,index=row["xyz"],row["index"]
    assert all(o.data==mesh for o in objects)
    assert len(mesh.vertices)==len(coords)//3 and len(mesh.polygons)==len(index)//3
    for i,v in enumerate(mesh.vertices):
        x,y,z=coords[i*3:i*3+3]
        assert (v.co-Vector((x,-z,y))).length<.001
    assert all(tuple(f.vertices)==tuple(index[i*3:i*3+3]) for i,f in enumerate(mesh.polygons))
    for obj,m in zip(objects,row["matrices"],strict=True):
        target=helpers["from_three"](m)
        assert max(abs(a-b) for r,s in zip(obj.matrix_world,target) for a,b in zip(r,s))<.001
    if row["name"]=="shortcut-ice-decks":
        shader=mesh.materials[0].node_tree.nodes.get("Principled BSDF")
        assert abs(shader.inputs["Alpha"].default_value-.48)<.00001
guides=[o for o in scene.objects if o.get("atlas_kind") in {"air_deck","air_span"}]
assert len(guides)==3 and all(o.hide_render and o.display_type=="WIRE" for o in guides)
assert not bpy.data.libraries
print(f"Verified {len(parts)} exact native shortcut placements, {len(data)} meshes and all three clearance windows.")
