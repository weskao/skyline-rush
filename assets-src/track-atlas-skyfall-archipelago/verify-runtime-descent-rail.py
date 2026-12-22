"""Compare the portable Blender rail directly to current game buffers."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
def verify_outer_rail(edge):
    rows = run_path(str(HERE / "descent-rail-runtime-data.py"))["read_outer_rail"](edge)
    native = {obj[f"{edge}_chunk"]:obj for obj in bpy.context.scene.objects
              if obj.get("source_file")==f"skyfall-runtime-{edge}-rail.blend"}
    assert native.keys()=={row["id"] for row in rows}
    assert len({obj.data.materials[0] for obj in native.values()})==1
    bpy.context.view_layer.update()
    total=0
    for row in rows:
        obj=native[row["id"]]
        assert len(obj.vertex_groups)==4+(edge in {"a-ground","midway-one"})
        p,c,f=(row[k] for k in ("p","c","f"))
        mesh=obj.data
        assert len(mesh.vertices)*3==len(p) and len(mesh.polygons)*3==len(f)
        for vertex,v in zip(mesh.vertices,zip(p[::3],p[1::3],p[2::3]),strict=True):
            x,y,z=v
            assert (obj.matrix_world @ vertex.co - Vector((x,-z,y))).length < .002
        for face,triangle in zip(mesh.polygons,zip(f[::3],f[1::3],f[2::3]),strict=True):
            assert tuple(face.vertices)==triangle
        for color,rgb in zip(mesh.color_attributes["AtlasColor"].data,
                             zip(c[::3],c[1::3],c[2::3]),strict=True):
            assert (Vector(color.color)-Vector((*rgb,1))).length<.00001
        total+=len(mesh.polygons)
    print(f"Verified {len(native)} exact Skyfall {edge} rail chunks, {total} triangles.")


if __name__ == "__main__":
    verify_outer_rail("descent")
