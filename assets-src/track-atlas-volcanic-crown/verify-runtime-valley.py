"""Verify native faces, terrain tint and continuous lava UV from game meshes."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
expected=run_path(str(here/"build-runtime-valley.py"))["extract"]()
parts={o["runtime_valley_key"]:o for o in bpy.context.scene.objects
       if o.get("source_file")=="volcanic-crown-runtime-valley.blend"}
assert len(parts)==len(expected)
assert sum(o["runtime_valley_side"]=="lava" for o in parts.values())==71
for r in expected:
    obj=parts[r["key"]]
    m=obj.data
    p,i=r["points"],r["faces"]
    assert len(m.vertices)==len(p)//3 and len(m.polygons)==len(i)//3
    for j,v in enumerate(m.vertices):
        x,y,z=p[3*j:3*j+3]
        assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.001
    assert all(tuple(face.vertices)==tuple(i[3*j:3*j+3]) for j,face in enumerate(m.polygons))
    if r["uv"]:
        layer=m.uv_layers["LavaRibbonUV"]
        for loop in m.loops:
            k=2*loop.vertex_index
            assert (layer.data[loop.index].uv-Vector(r["uv"][k:k+2])).length<.00001
    if r["colors"]:
        values=m.color_attributes["AtlasColor"].data
        assert all(max(abs(a-b) for a,b in zip(values[j].color[:3],r["colors"][3*j:3*j+3]))<.00001
                   for j in range(len(m.vertices)))
old={o.get("source_file") for o in bpy.context.scene.objects}
assert {"volcanic-crown-runtime-gallery.blend","volcanic-crown-runtime-basalt.blend",
        "volcanic-crown-runtime-descent-kerbs.blend","volcanic-crown-runtime-lava-banks.blend"}<=old
print(f"Verified {len(parts)} extra terrain/lava parts, including 71 UV-edited lava ribbons.")
