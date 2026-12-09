"""Check exact deck surfaces, UVs and pylon instances in the reopened route layout."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Matrix,Vector

here=Path(__file__).resolve().parent
data=run_path(str(here/"build-runtime-shortcuts.py"))["extract"]()
scene=bpy.context.scene
objects=[o for o in scene.objects if o.get("source_file")=="stormline-runtime-shortcuts.blend"]
decks={o["runtime_from"]:o for o in objects if o["runtime_kind"]=="solid_deck"}
pylons={o["runtime_instance"]:o for o in objects if o["runtime_kind"]=="warning_pylon"}
assert len(decks)==len(data["decks"])==2
assert len(pylons)==len(data["pylons"]["instances"])==25
assert len({o.data for o in pylons.values()})==1
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))


def check(mesh,row):
    p,index,uv=(row[k] for k in ("points","indices","uv"))
    assert len(mesh.vertices)==len(p)//3 and len(mesh.polygons)==len(index)//3
    for i,v in enumerate(mesh.vertices):
        x,y,z=p[i*3:i*3+3]
        assert (v.co-Vector((x,-z,y))).length<.001
    assert all(tuple(f.vertices)==tuple(index[i*3:i*3+3]) for i,f in enumerate(mesh.polygons))
    layer=mesh.uv_layers["RuntimeUV"].data
    for face_loop in mesh.loops:
        i=face_loop.vertex_index*2
        assert (layer[face_loop.index].uv-Vector(uv[i:i+2])).length<.001


for row in data["decks"]:
    obj=decks[row["from"]]
    assert obj["runtime_to"]==row["to"]
    check(obj.data,row)
check(pylons[0].data,data["pylons"])
for i,row in enumerate(data["pylons"]["instances"]):
    m=basis@Matrix([row[j::4] for j in range(4)])@basis.inverted()
    assert max(abs(a-b) for r,s in zip(pylons[i].matrix_world,m) for a,b in zip(r,s))<.001
guides=[o for o in scene.objects if o.get("atlas_kind")=="air_deck"]
assert len(guides)==2 and all(o.hide_render and o.display_type=="WIRE" for o in guides)
assert len([o for o in scene.objects if o.get("atlas_kind")=="air_corridor"])==1
assert not bpy.data.libraries
print("Verified both exact Stormline slabs and underside UVs, 25 linked markers and a non-solid corridor.")
