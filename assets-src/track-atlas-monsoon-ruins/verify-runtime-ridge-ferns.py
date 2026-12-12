"""Check the linked ferns against the exact game rest pose in the assembled route."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
data = run_path(str(here / "build-runtime-ridge-ferns.py"))["extract"]()
objects = {
    o.name: o for o in bpy.context.scene.objects
    if o.get("source_file") == "monsoon-runtime-ridge-ferns.blend"
}
assert len(objects) == sum(len(tile["items"]) for tile in data["tiles"]) == 708
meshes = {obj.data for obj in objects.values()}
assert len(meshes) == 1, "all 708 poses should link to a single editable mesh"
mesh = meshes.pop()
p, f = data["p"], data["f"]
for vertex, (x, y, z) in zip(mesh.vertices, zip(p[::3], p[1::3], p[2::3], strict=True), strict=True):
    assert max(abs(a - b) for a, b in zip(vertex.co, (x, -z, y), strict=True)) < 1e-6
assert [tuple(face.vertices) for face in mesh.polygons] == list(zip(f[::3], f[1::3], f[2::3], strict=True))
basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()
for tile in data["tiles"]:
    for slot, item in enumerate(tile["items"], start=1):
        obj = objects[f"Fern {tile['from']:05d} · {slot:02d}"]
        values = item["transform"]
        match = basis @ Matrix([values[axis::4] for axis in range(4)]) @ inverse
        assert max(abs(a - b) for u, v in zip(obj.matrix_world, match, strict=True)
                   for a, b in zip(u, v, strict=True)) < .002
        assert max(abs(a - min(b, 1)) for a, b in zip(obj.color[:3], item["color"], strict=True)) < 1e-6
print("Verified 708 exact runtime fern poses and colors over one shared ten-triangle mesh.")
