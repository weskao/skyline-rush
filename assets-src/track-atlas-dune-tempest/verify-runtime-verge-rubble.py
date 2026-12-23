"""Compare the broken sandstone and roadside stacks in the route layout with the streamed game geometry."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

source = run_path(str(Path(__file__).resolve().parent / "build-runtime-verge-rubble.py"))
rows = source["extract"]()
parts = {o.name: o for o in bpy.context.scene.objects if o.get("source_file") == source["BLEND"]}
assert len(parts) == len(rows) == 12
for row in rows:
    obj = parts[f"{row['id']} · {row['part']}"]
    mesh, p, i, c = obj.data, row["points"], row["indices"], row["colors"]
    tint = mesh.color_attributes["AtlasColor"].data
    assert len(mesh.vertices) == len(tint) == len(p) // 3 and len(mesh.polygons) == len(i) // 3
    for k, v in enumerate(mesh.vertices):
        x, y, z = p[k*3:k*3+3]
        assert (obj.matrix_world @ v.co - Vector((x, -z, y))).length < .001
        assert max(abs(a - b) for a, b in zip(tint[k].color[:3], c[k*3:k*3+3])) < .000001
    assert all(tuple(f.vertices) == tuple(i[k*3:k*3+3]) for k, f in enumerate(mesh.polygons))
assert not bpy.data.libraries
print(f"Verified {len(parts)} exact verge sections, {sum(len(r['indices']) // 3 for r in rows)} triangles.")
