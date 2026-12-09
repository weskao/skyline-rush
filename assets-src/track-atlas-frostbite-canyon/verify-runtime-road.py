"""Verify full race road and paint with no duplicate rendered guide ribbon."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
source=run_path(str(here/"build-runtime-road.py"))["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="frostbite-runtime-road.blend"]
actual={(o["runtime_kind"],o["runtime_station_m"]):o for o in parts}
assert len(actual)==len(parts)==len(source)==52
for row in source:
    obj=actual[row["kind"],row["station"]]
    mesh=obj.data
    p,c,index=(row[k] for k in ("xyz","colors","faces"))
    assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(index)//3
    palette=mesh.color_attributes.get("AtlasColor")
    assert (palette is None)==(c is None)
    for i,v in enumerate(mesh.vertices):
        x,y,z=p[i*3:i*3+3]
        assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.001
        if c is not None:
            assert all(abs(a-b)<.000001 for a,b in zip(palette.data[i].color[:3],c[i*3:i*3+3]))
    assert all(tuple(face.vertices)==tuple(index[i*3:i*3+3]) for i,face in enumerate(mesh.polygons))
road=[o for o in parts if o["runtime_kind"]=="race-road"]
markings=[o for o in parts if o["runtime_kind"]=="road-paint"]
assert len(road)==len(markings)==26
assert {o["runtime_station_m"] for o in road}==set(range(0,15001,600))
assert len({o.data.materials[0] for o in road})==len({o.data.materials[0] for o in markings})==1
guide,=(obj for obj in scene.objects if obj.get("atlas_kind")=="road")
assert guide.hide_render and guide.display_type=="WIRE"
assert not bpy.data.libraries
print("Verified 26 exact race road and 26 paint mesh tiles, including the 1.5 km visible finish runout.")
