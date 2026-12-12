"""Check transforms, placement colours, and Blender's instance-node preview."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Euler,Vector

here=Path(__file__).resolve().parent
fn=run_path(str(here/"build-runtime-forest.py"))
source=fn["extract"]()
canopy=run_path(str(here/"build-runtime-canopy.py"))
palettes={row["part"]:row for row in canopy["extract"]()}
assets=[o for o in bpy.context.scene.objects if o.get("source_file")=="monsoon-runtime-forest.blend"]
assert len(assets)==6
for name,rows in zip(fn["PARTS"],source,strict=True):
    inst,=filter(lambda o:o["forest_kind"]==name and o["forest_role"]=="placement",assets)
    template,=filter(lambda o:o["forest_kind"]==name and o["forest_role"]=="template",assets)
    assert template.hide_render and len(template.data.polygons)>0
    stock=palettes[name]
    native=template.data.color_attributes["AtlasColor"].data
    tint=canopy["linear_tint"](stock["tint"])
    values=stock["c"]
    assert len(native)*3==len(values)
    for i,rgb in enumerate(native):
        assert all(abs(a-b*t)<1e-6 for a,b,t in zip(rgb.color[:3],values[i*3:i*3+3],tint)),(name,i)
    nodes=inst.modifiers[0].node_group.nodes
    assert nodes.get("Object Info").inputs["Object"].default_value==template
    mesh=inst.data
    assert len(mesh.vertices)==len(rows)
    attrs=mesh.attributes
    tint=mesh.color_attributes["RaceInstanceTint"].data
    for i,row in enumerate(rows):
        p,r,s=fn["transformed"](row)
        assert (mesh.vertices[i].co-p).length<.002
        assert abs(abs(Euler(attrs["RaceRotation"].data[i].vector).to_quaternion().dot(r.to_quaternion()))-1)<.00001
        assert (Vector(attrs["RaceScale"].data[i].vector)-s).length<.00001
        assert max(abs(a-b) for a,b in zip(tint[i].color[:3],row["tint"]))<.00001
        assert attrs["RaceChunk"].data[i].value==row["chunk"]
        assert attrs["RaceTreeID"].data[i].value==row["index"]
bpy.context.view_layer.update()
graph=bpy.context.evaluated_depsgraph_get()
count=sum(1 for x in graph.object_instances if x.is_instance and (x.parent.original.get("forest_role")=="placement"))
assert count==sum(map(len,source)),count
assert not bpy.data.libraries
print(f"Verified {count} evaluated placements using three shared race tree meshes.")
