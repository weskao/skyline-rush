"""Compare the assembled market positions, vertex colors and mesh with the game."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Matrix, Vector

source = run_path(str(Path(__file__).with_name("build-runtime-market-stalls.py")))["extract"]()
parts = {o.name: o for o in bpy.context.scene.objects
         if o.get("source_file") == "taipei-runtime-market-stalls.blend"}
assert len(parts) == len(source["transforms"]) == 34
assert {o["race_station_m"] for o in parts.values()} == {item["s"] for item in source["transforms"]}
assert len({o.data for o in parts.values()}) == 1
basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()
approach = [item for item in source["transforms"] if item["s"] < 5330]
assert sorted(round(item["s"]) for item in approach if item["side"] < 0) == [5014, 5115, 5136, 5176]
assert sorted(round(item["s"]) for item in approach if item["side"] > 0) == [
    4934, 4960, 5021, 5053, 5086, 5118, 5181, 5206, 5233, 5293
]
for item in source["transforms"]:
    obj = parts[f"Market stall · {item['s']:.1f} m"]
    expected = basis @ Matrix([item["matrix"][i::4] for i in range(4)]) @ inverse
    assert max(abs(a - b) for row, ref in zip(obj.matrix_world, expected) for a, b in zip(row, ref)) < .001
mesh = next(iter(parts.values())).data
raw, faces, palette = (source[name] for name in ("points", "indices", "colors"))
colors = mesh.color_attributes["AtlasColor"].data
assert len(mesh.vertices) * 3 == len(raw) == len(palette)
assert len(mesh.polygons) * 3 == len(faces)
for i, vertex in enumerate(mesh.vertices):
    x, y, z = raw[3*i:3*i+3]
    assert (vertex.co - Vector((x, -z, y))).length < .00001
    assert max(abs(a - b) for a, b in zip(colors[i].color[:3], palette[3*i:3*i+3])) < .00001
assert all(tuple(face.vertices) == tuple(faces[3*i:3*i+3]) for i, face in enumerate(mesh.polygons))
print(f"Verified {len(parts)} market transforms, including {len(approach)} approach stalls, and {len(mesh.polygons)} shared triangles.")
