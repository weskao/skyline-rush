"""Verify the visible pylon transforms and landmark arch meshes."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
f=run_path(str(here/"build-runtime-markers.py"))
rows=f["extract"]()
parts=[o for o in bpy.context.scene.objects if o.get("source_file")=="volcanic-crown-runtime-markers.blend"]
lookup={(o["runtime_pavement_key"],o["runtime_pavement_index"]):o for o in parts}
assert len(parts)==len(lookup)==sum(len(r["transforms"]) for r in rows)
for row in rows:
    group=[lookup[row["key"],i] for i in range(len(row["transforms"]))]
    assert len({obj.data for obj in group})==1
    for obj,t in zip(group,row["transforms"],strict=True):
        assert max(abs(a-b) for u,v in zip(obj.matrix_world,f["model_transform"](t)) for a,b in zip(u,v))<.001
    if row["stations"]: assert [o["runtime_warning_station_m"] for o in group]==row["stations"]
    m=group[0].data
    p,idx=row["points"],row["indices"]
    assert len(m.vertices)==len(p)//3 and len(m.polygons)==len(idx)//3
    for j,v in enumerate(m.vertices):
        x,y,z=p[j*3:j*3+3]
        assert (v.co-Vector((x,-z,y))).length<.001
    assert all(tuple(p.vertices)==tuple(idx[i*3:i*3+3]) for i,p in enumerate(m.polygons))
    if row["uv"]:
        layer=m.uv_layers["RuntimeUV"]
        for loop in m.loops:
            k=loop.vertex_index*2
            assert (layer.data[loop.index].uv-Vector(row["uv"][k:k+2])).length<.001
    mat=m.materials[0].node_tree.nodes.get("Principled BSDF")
    assert abs(mat.inputs["Alpha"].default_value-row["alpha"])<.00001
marks=[o for o in parts if o["runtime_kind"]=="visible-shortcut-pylons"]
assert len(marks)==43 and len({o.data for o in marks})==1
assert len([o for o in parts if o["runtime_kind"] in {"basalt-foot", "basalt-span"}])==3
assert len({o.data for o in parts})==3
print(f"Verified {len(marks)} linked shortcut warnings and three native arch parts.")
