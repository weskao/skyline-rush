"""Compare the assembled waterfall carrier poses, topology and UVs to runtime."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Matrix, Vector

source = run_path(str(Path(__file__).with_name("build-runtime-cascades.py")))["extract"]()
parts = {obj.name: obj for obj in bpy.context.scene.objects
         if obj.get("source_file") == "skyfall-runtime-cascades.blend"}
assert len(parts) == 10 and len({obj.data for obj in parts.values()}) == 6
basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()
for i, part in enumerate(source, 1):
    meshes = set()
    for j, transform in enumerate(part["transforms"], 1):
        obj = parts[f"{part['name']} {i} · {j}"]
        meshes.add(obj.data)
        m = basis @ Matrix([transform[n::4] for n in range(4)]) @ inverse
        assert max(abs(a - b) for row, ref in zip(obj.matrix_world, m) for a, b in zip(row, ref)) < .001, obj.name
    mesh, = meshes
    assert len(mesh.vertices) * 3 == len(part["p"])
    assert len(mesh.polygons) * 3 == len(part["f"])
    for i, vertex in enumerate(mesh.vertices):
        x, y, z = part["p"][i*3:i*3+3]
        assert (vertex.co - Vector((x, -z, y))).length < .00001
    assert all(tuple(face.vertices) == tuple(part["f"][i*3:i*3+3]) for i, face in enumerate(mesh.polygons))
    if part["uv"]:
        layer = mesh.uv_layers["RuntimeUV"]
        for loop in mesh.loops:
            u, v = part["uv"][2*loop.vertex_index:2*loop.vertex_index+2]
            assert (layer.data[loop.index].uv - Vector((u, v))).length < .00001
    if part["c"]:
        paint = mesh.color_attributes["AtlasColor"]
        for i, vertex in enumerate(paint.data):
            rgb = part["c"][i*3:i*3+3]
            assert (Vector(vertex.color) - Vector((*rgb,1))).length < .00001
print("Verified all ten native waterfall carriers/lips with runtime UV, rock paint and world placement.")
