"""Verify every assembled deck parapet against its rendered Three.js mesh."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
rows = run_path(str(here / "build-runtime-deck-parapets.py"))["extract"]()
parts = [o for o in bpy.context.scene.objects
         if o.get("source_file") == "stormline-runtime-deck-parapets.blend"]
chunks = {o["runtime_parapet_key"]: o for o in parts}
assert len(rows) == len(parts) == len(chunks) == 11
for row in rows:
    obj = chunks[row["key"]]
    mesh = obj.data
    p, c, indices = (row[k] for k in ("p", "c", "i"))
    assert len(mesh.vertices) * 3 == len(p) == len(c)
    assert len(mesh.polygons) * 3 == len(indices)
    colors = mesh.color_attributes["AtlasColor"]
    assert colors.domain == "POINT"
    for i, vertex in enumerate(mesh.vertices):
        x, y, z = p[i * 3:i * 3 + 3]
        assert (obj.matrix_world @ vertex.co - Vector((x, -z, y))).length < .002
        assert all(abs(a - b) < .00001 for a, b in zip(colors.data[i].color, (*c[i * 3:i * 3 + 3], 1)))
    for i, face in enumerate(mesh.polygons):
        assert tuple(face.vertices) == tuple(indices[i * 3:i * 3 + 3])
print(f"Verified {len(chunks)} exact Stormline parapet meshes, world positions, winding and vertex colors.")
