"""Compare linked forest poses and meshes against the high quality game scene."""
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Matrix, Vector

source = run_path(str(Path(__file__).with_name("build-runtime-fir-bands.py")))["extract"]()
forest = {o.name: o for o in bpy.context.scene.objects if "forest_station_m" in o}
expected_names = {f"{layer['name']} · {pose['station']:04d} m"
                  for layer in source for pose in layer["poses"]}
assert len(source) == 3 and len(expected_names) == sum(len(layer["poses"]) for layer in source)
assert set(forest) == expected_names and len({o.data for o in forest.values()}) == 3
basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()
for layer in source:
    meshes = set()
    for pose in layer["poses"]:
        m = pose["station"]
        obj = forest[f"{layer['name']} · {m:04d} m"]
        meshes.add(obj.data)
        assert obj["forest_station_m"] == m
        expected = basis @ Matrix([pose["transform"][i::4] for i in range(4)]) @ inverse
        assert max(abs(a - b) for row, ref in zip(obj.matrix_world, expected) for a, b in zip(row, ref)) < .001
    mesh, = meshes
    raw, indices = layer["positions"], layer["indices"]
    assert len(mesh.vertices) * 3 == len(raw)
    assert len(mesh.polygons) * 3 == len(indices)
    for i, vertex in enumerate(mesh.vertices):
        x, y, z = raw[3*i:3*i+3]
        assert (vertex.co - Vector((x, -z, y))).length < .00001
    assert all(tuple(poly.vertices) == tuple(indices[3*i:3*i+3]) for i, poly in enumerate(mesh.polygons))
    assert max(abs(a - b) for a, b in zip(mesh.materials[0].diffuse_color[:3], layer["color"])) < .00001
print(f"Verified {len(forest)} native fir parts, their shared meshes and placements against the game.")
