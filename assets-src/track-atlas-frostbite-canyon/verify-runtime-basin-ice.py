"""Compare all visible basin ice triangles and colors with the current Frostbite race geometry."""
import ast
import json
from pathlib import Path
from subprocess import check_output

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
exporter = ast.parse((here / "build-runtime-basin-ice.py").read_text())
code = next(ast.literal_eval(stmt.value) for stmt in exporter.body if isinstance(stmt, ast.Assign)
            and any(isinstance(target, ast.Name) and target.id == "code" for target in stmt.targets))
rows = json.loads(check_output(["node", "--input-type=module", "-e", code], cwd=here.parent.parent, text=True))
parts = {o.name: o for o in bpy.context.scene.objects if o.get("source_file") == "frostbite-runtime-basin-ice.blend"}
assert set(parts) == {row["name"] for row in rows} and len(parts) == 7

for row in rows:
    obj = parts[row["name"]]
    mesh = obj.data
    position, color, faces = (row[k] for k in ("points", "colors", "faces"))
    assert len(mesh.vertices) * 3 == len(position) == len(color)
    assert len(mesh.polygons) * 3 == len(faces)
    native_color = mesh.color_attributes["AtlasColor"].data
    for i, vertex in enumerate(mesh.vertices):
        x, y, z = position[i*3:i*3+3]
        assert ((obj.matrix_world @ vertex.co) - Vector((x, -z, y))).length < .002
        assert max(abs(a - b) for a, b in zip(native_color[i].color[:3], color[i*3:i*3+3])) < .000001
    assert all(tuple(p.vertices) == tuple(faces[i*3:i*3+3]) for i,p in enumerate(mesh.polygons))

assert not bpy.data.libraries
print("Verified 7 basin ice parts: exact runtime world positions, face order and vertex colors.")
