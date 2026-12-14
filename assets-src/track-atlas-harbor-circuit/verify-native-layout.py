"""Run in background Blender with the checked-in Harbor blend already open."""
import json
import math
import sys
from pathlib import Path

import bpy

_TOLERANCE = 0.00018
assert "--" in sys.argv, "supply the runtime verification JSON after --"
data = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
meshes = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
assert meshes.keys() == data["parts"].keys(), (meshes.keys() ^ data["parts"].keys())
assert meshes["Inner Guardrail"].data == meshes["Outer Guardrail"].data

def max_distance(actual, expected):
    assert len(actual) == len(expected)
    return max((math.dist(a, b) for a, b in zip(actual, expected)), default=0.0)

err_v = 0.0
triangles = 0
for name, expected in data["parts"].items():
    obj = meshes[name]
    mesh = obj.data
    error = max_distance(
        [tuple(obj.matrix_world @ v.co) for v in mesh.vertices],
        expected["positions"],
    )
    assert error <= _TOLERANCE, (name, "world position", error)
    err_v = max(err_v, error)
    assert [list(p.vertices) for p in mesh.polygons] == expected["triangles"], (name, "winding")
    triangles += len(mesh.polygons)
    if "uvs" in expected:
        uv = mesh.uv_layers["Three.js UV"].data
        err = max_distance(
            [tuple(x.uv) for x in uv],
            [expected["uvs"][loop.vertex_index] for loop in mesh.loops],
        )
        assert err <= 1e-6, (name, "UVs", err)
    if "colors" in expected:
        attr = mesh.color_attributes["Runtime Linear Color"]
        assert attr.domain == "POINT"
        err = max_distance([tuple(x.color[:3]) for x in attr.data], expected["colors"])
        assert err <= 1e-6, (name, "vertex colors", err)
    assert len(mesh.materials) == 1, (name, "material")
    color_error = math.dist(mesh.materials[0].diffuse_color[:3], expected["material"]["linear"])
    assert color_error <= 1e-6, (name, "base color", color_error)

curve = bpy.data.objects["Harbor workboat | closed seaward path"]
spline, = curve.data.splines
assert spline.type == "POLY" and spline.use_cyclic_u
err_path = max_distance(
    [tuple(curve.matrix_world @ p.co.xyz) for p in spline.points],
    data["closedBoatPath"],
)
assert err_path <= _TOLERANCE, ("workboat path", err_path)
assert len(curve.data.splines[0].points) == 1024
print(f"HARBOR_RUNTIME_NATIVE_VERIFIED {len(meshes)} meshes, {triangles} exact triangle windings, "
      f"max world deviation {err_v:.9f} m, closed boat path deviation {err_path:.9f} m")
