"""Check the reopened caldera scene against the actual streamed race chunk."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Matrix, Vector

here=Path(__file__).resolve().parent
sources=run_path(str(here/"build-runtime-crater.py"))["extract"]()
objects={o["runtime_name"]:o for o in bpy.context.scene.objects if o.get("runtime_name") in {"volcano-crater","crater-lava"}}
assert len(objects)==2
for source in sources:
    name=source["name"]
    obj=objects[name]
    mesh=obj.data
    points,indices=source["points"],source["indices"]
    matrix=Matrix([source["matrix"][i::4] for i in range(4)])
    assert len(mesh.vertices)==len(points)//3 and len(mesh.polygons)==len(indices)//3
    for i,v in enumerate(mesh.vertices):
        x,y,z,_=matrix@Vector(points[i*3:i*3+3]+[1])
        assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.002
    for i,p in enumerate(mesh.polygons):
        assert list(p.vertices)==indices[i*3:i*3+3]
    if source["colors"] is not None:
        palette=mesh.color_attributes["AtlasColor"]
        for i,v in enumerate(palette.data):
            assert all(abs(a-b)<.000001 for a,b in zip(v.color[:3],source["colors"][i*3:i*3+3]))
    else:
        assert obj.get("static_preview_of")
assert not bpy.data.libraries
print("Verified exact race caldera and lake transforms, positions, faces and wall colours.")
