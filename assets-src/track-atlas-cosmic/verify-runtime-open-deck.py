"""Check native coordinates, tint and instance transforms of the orbital support bays."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
tools=run_path(str(here/"build-runtime-open-deck.py"))
rows=tools["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="cosmic-runtime-open-deck.blend"]
assert len(parts)==len(rows["instances"])
assert len({o.data for o in parts})==1
part={o["race_station_m"]:o for o in parts}
assert len(part)==len(parts)
for instance in rows["instances"]:
    target=tools["matrix_for"](instance["matrix"])
    actual=part[instance["station"]].matrix_world
    assert max(abs(a-b) for r,s in zip(actual,target) for a,b in zip(r,s))<.001
mesh=parts[0].data
p,c,f=(rows["prototype"][k] for k in ("xyz","color","index"))
assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(f)//3
for i,v in enumerate(mesh.vertices):
    x,y,z=p[i*3:i*3+3]
    assert (v.co-Vector((x,-z,y))).length<.001
    assert all(abs(a-b)<.000001 for a,b in zip(mesh.color_attributes["AtlasColor"].data[i].color[:3],c[i*3:i*3+3]))
assert all(tuple(face.vertices)==tuple(f[i*3:i*3+3]) for i,face in enumerate(mesh.polygons))
assert not bpy.data.libraries
print(f"Verified {len(parts)} world-anchored Cosmic open-deck modules and one shared mesh.")
