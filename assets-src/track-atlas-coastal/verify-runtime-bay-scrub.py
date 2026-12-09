"""Verify the reopened marram colour, placement and triangles against the game."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
source=run_path(str(here/"build-runtime-bay-scrub.py"))["extract"]()
scene=bpy.context.scene
plants=[obj for obj in scene.objects if obj.get("source_file")=="coastal-runtime-bay-scrub.blend"]
assert len(plants)==len(source)
objects={obj["chunk_start_m"]:obj for obj in plants}
assert len(objects)==len(source)
for row in source:
    obj=objects[row["from"]]
    assert list(obj["scrub_stations_m"])==row["stations"]
    p,c=row["points"],row["col"]
    mesh=obj.data
    assert len(mesh.vertices)==len(p)//3
    assert len(mesh.polygons)==len(p)//9
    colors=mesh.color_attributes["AtlasColor"].data
    for i,vert in enumerate(mesh.vertices):
        x,y,z=p[3*i:3*i+3]
        assert (obj.matrix_world@vert.co-Vector((x,-z,y))).length<.001
        assert all(abs(a-b)<.000001 for a,b in zip(colors[i].color[:3],c[3*i:3*i+3]))
    for i,face in enumerate(mesh.polygons):
        assert tuple(face.vertices)==(i*3,i*3+1,i*3+2)
assert not bpy.data.libraries
print(f"Verified exact vertex colours and positions for {len(plants)} native Coastal marram sections.")
