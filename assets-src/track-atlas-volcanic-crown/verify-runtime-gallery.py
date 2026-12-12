"""Verify native gallery solids and hidden UV carriers against the current race."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
rows = run_path(str(here / "build-runtime-gallery.py"))["extract"]()
parts = {obj["runtime_gallery_key"]: obj for obj in bpy.context.scene.objects
         if obj.get("source_file") == "volcanic-crown-runtime-gallery.blend"}
checked = set()

def to_world(p, i):
    x, y, z = p[i:i+3]
    return Vector((x, -z, y))

for row in rows:
    for solid in row["solids"]:
        groups = {}
        for i, swatch in enumerate(solid["paint"]):
            groups.setdefault(swatch, []).append(i)
        for swatch, ids in groups.items():
            key = f"{row['from']}|{solid['side']}|{swatch}"
            obj = parts[key]
            checked.add(key)
            for face, i in zip(obj.data.polygons, ids, strict=True):
                for j, v in enumerate(face.vertices):
                    assert (obj.matrix_world @ obj.data.vertices[v].co -
                            to_world(solid["points"], i * 9 + j * 3)).length < .002
    key = f"{row['from']}|steam"
    obj = parts[key]
    checked.add(key)
    mesh, vapor = obj.data, row["vapor"]
    assert obj.hide_render and obj.parent is None
    assert len(mesh.vertices) == 8 and len(mesh.polygons) == 4
    # Hidden viewport collections are not evaluated by Blender's depsgraph.
    # The unparented guide's stored basis gives its exact saved placement.
    basis = obj.matrix_basis
    for i, v in enumerate(mesh.vertices):
        assert (basis @ v.co - to_world(vapor["points"], i * 3)).length < .002
    for i, face in enumerate(mesh.polygons):
        assert tuple(face.vertices) == tuple(vapor["indices"][i * 3:i * 3 + 3])
    for loop in mesh.loops:
        k = loop.vertex_index * 2
        assert (mesh.uv_layers["Runtime steam UV"].data[loop.index].uv -
                Vector(vapor["uv"][k:k + 2])).length < .00001
assert checked == set(parts) and len(rows) == 4
print(f"Verified {len(parts)} editable gallery meshes including eight hidden steam UV carriers.")
