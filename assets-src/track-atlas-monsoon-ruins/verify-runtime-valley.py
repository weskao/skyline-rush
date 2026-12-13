"""Verify editable valley geometry against the actual race and original dressing."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
rows=run_path(str(here/"build-runtime-valley.py"))["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="monsoon-runtime-valley.blend"]
assert len(parts)==len(rows)
indexed={(o["runtime_from_m"],o["runtime_side"]):o for o in parts}
assert len(indexed)==len(parts)
for row in rows:
    obj=indexed[row["from"],row["side"]]
    assert obj["runtime_to_m"]==row["to"]
    mesh=obj.data
    p,c,i=(row[k] for k in ("points","colors","faces"))
    assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(i)//3
    colors=mesh.color_attributes["AtlasColor"].data
    for j,v in enumerate(mesh.vertices):
        x,y,z=p[j*3:j*3+3]
        assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.001
        assert all(abs(a-b)<.000001 for a,b in zip(colors[j].color[:3],c[j*3:j*3+3]))
    assert all(tuple(f.vertices)==tuple(i[j*3:j*3+3]) for j,f in enumerate(mesh.polygons))
assert len({obj.data.materials[0] for obj in parts})==1
assert len([o for o in scene.objects if o.get("source_file")=="monsoon-runtime-entry-ruins.blend"])==27
assert len([o for o in scene.objects if o.get("source_file")=="monsoon-runtime-waterfall-gorge.blend"])==10
assert not bpy.data.libraries
print(f"Verified the same runtime vertex colors for {len(parts)} continuous Monsoon banks.")
