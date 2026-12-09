"""Compare the open Blender file with the exact in-game portal positions, faces and colors."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
expected=run_path(str(here/"build-runtime-entry-portals.py"))["extract"]()
scene=bpy.context.scene
parts={o["runtime_station_m"]:o for o in scene.objects if o.get("source_file")=="monsoon-runtime-entry-portals.blend"}
assert list(sorted(parts))==[144,538,806,1310]
for row in expected:
    obj=parts[row["station"]]
    g=obj.data
    p,c,i=(row[k] for k in ("points","colors","indices"))
    assert len(g.vertices)==len(p)//3 and len(g.polygons)==len(i)//3==148
    swatches=g.color_attributes["AtlasColor"].data
    for j,v in enumerate(g.vertices):
        x,y,z=p[j*3:j*3+3]
        assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.001
        assert all(abs(a-b)<.000001 for a,b in zip(swatches[j].color[:3],c[j*3:j*3+3]))
    assert all(tuple(f.vertices)==tuple(i[j*3:j*3+3]) for j,f in enumerate(g.polygons))
assert len({o.data.materials[0] for o in parts.values()})==1
print("Verified four native recessed roadside portal structures and colors.")
