"""Check that the ice arch, crystals and road delineators match the live route."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
tools=run_path(str(here/"build-runtime-shortcuts.py"))
data=run_path(str(here/"build-runtime-landmarks.py"))["extract"]()
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="frostbite-runtime-landmarks.blend"]
assert len(parts)==1317 and len({o.data for o in parts})==5
for row in data["input"]:
    objects=sorted((o for o in parts if o["runtime_landmark"]==row["key"]),key=lambda o:o["runtime_instance"])
    xyz,faces=row["pos"],row["faces"]
    assert len(objects)==len(row["transforms"])
    mesh=objects[0].data
    assert len(mesh.vertices)==len(xyz)//3 and len(mesh.polygons)==len(faces)//3
    for i,v in enumerate(mesh.vertices):
        x,y,z=xyz[i*3:i*3+3]
        assert (v.co-Vector((x,-z,y))).length<.001
    assert all(tuple(f.vertices)==tuple(faces[i*3:i*3+3]) for i,f in enumerate(mesh.polygons))
    pigment=row["pigment"]
    colors=mesh.color_attributes.get("AtlasCrystalPigment")
    assert (pigment is None) == (colors is None), row["key"]
    if colors is not None:
        assert colors.domain=="POINT" and len(colors.data)==len(mesh.vertices)
        for i,entry in enumerate(colors.data):
            assert all(abs(a-b)<1e-6 for a,b in zip(entry.color,(*pigment[i*3:i*3+3],1)))
        shader=mesh.materials[0].node_tree.nodes.get("Principled BSDF")
        tint=shader.inputs["Base Color"].links[0].from_node
        assert tint.blend_type=="MULTIPLY" and tint.inputs[0].default_value==1
        assert tint.inputs[2].links[0].from_node.layer_name==colors.name
    for i,(obj,m) in enumerate(zip(objects,row["transforms"],strict=True)):
        assert obj.data==mesh and obj["runtime_instance"]==i
        assert max(abs(a-b) for r,s in zip(obj.matrix_world,tools["from_three"](m)) for a,b in zip(r,s))<.001
finish=[o for o in scene.objects if o.get("source_file")=="frostbite-runtime-runout-markers.blend"]
assert len(finish)==18
placed={tuple(round(v,3) for v in o.matrix_world.translation) for o in finish}
expected={tuple(round(v,3) for v in tools["from_three"](m).translation) for m in data["finishMatrix"]}
assert placed==expected
assert all(tuple(round(v,3) for v in o.matrix_world.translation) not in placed
           for o in parts if o["runtime_landmark"]=="Mainline reflector")
assert not bpy.data.libraries
print("Verified 1,160 linked mainline reflectors, 154 crystals and three exact ice arch layers; finish markers are not duplicated.")
