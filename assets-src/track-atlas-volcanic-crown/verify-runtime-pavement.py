"""Verify the exact source transform, indexed UV/geometry and shared runway marks."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
f=run_path(str(here/"build-runtime-pavement.py"))
rows=f["extract"]()
parts=[o for o in bpy.context.scene.objects if o.get("source_file")=="volcanic-crown-runtime-pavement.blend"]
lookup={(o["runtime_pavement_key"],o["runtime_pavement_index"]):o for o in parts}
assert len(parts)==len(lookup)==sum(len(r["transforms"]) for r in rows)
for row in rows:
    group=[lookup[row["key"],i] for i in range(len(row["transforms"]))]
    assert len({obj.data for obj in group})==1
    for obj,t in zip(group,row["transforms"],strict=True):
        assert max(abs(a-b) for u,v in zip(obj.matrix_world,f["model_transform"](t)) for a,b in zip(u,v))<.001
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
    if row["colors"]:
        data=m.color_attributes["AtlasColor"].data
        assert len(data)==len(m.vertices),row["key"]
        for i,d in enumerate(data):
            assert max(abs(a-b) for a,b in zip(d.color[:3],row["colors"][i*3:i*3+3]))<.00001
        assert mat.inputs["Base Color"].links[0].from_node.layer_name=="AtlasColor"
marks=[obj for obj in parts if obj["runtime_kind"]=="road-runout-marks"]
assert len(marks)==125 and len({o.data for o in marks})==1
for o in bpy.context.scene.objects:
    if o.get("atlas_kind") in {"road","air_deck","air_corridor"}:
        assert o.hide_render and o.display_type=="WIRE"
print(f"Verified {len(parts)} exact road/foundation/deck/runout placements with {len({o.data for o in parts})} meshes.")
