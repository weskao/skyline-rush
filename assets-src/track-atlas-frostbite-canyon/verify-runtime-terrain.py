"""Check reopened native terrain, including in the assembled layout, against the race."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
load_tiles = run_path(str(here / "build-runtime-terrain.py"))["load_tiles"]
expected = load_tiles()
terrain = [obj for obj in bpy.context.scene.objects if obj.get("runtime_tile") is not None]
assert len(terrain) == len(expected), f"expected {len(expected)} race tiles, found {len(terrain)}"
tiles = {obj["runtime_tile"]: obj for obj in terrain}
for row in expected:
    obj = tiles[row["tile"]]
    mesh = obj.data
    points, colours, faces = (row[k] for k in ("points", "colors", "faces"))
    assert len(mesh.vertices) == len(points) // 3
    assert len(mesh.polygons) == len(faces) // 3
    native_colours = mesh.color_attributes["AtlasColor"].data
    assert len(native_colours) == len(mesh.vertices)
    for i, vert in enumerate(mesh.vertices):
        x, y, z = points[i * 3:i * 3 + 3]
        assert (obj.matrix_world @ vert.co - Vector((x, -z, y))).length < .00025
        assert all(abs(a - b) < .000001 for a, b in zip(native_colours[i].color[:3], colours[i * 3:i * 3 + 3]))
    assert all(tuple(f.vertices) == tuple(faces[i*3:i*3+3]) for i, f in enumerate(mesh.polygons))
    assert not any(face.use_smooth for face in mesh.polygons)
assert len({obj.data.materials[0].as_pointer() for obj in terrain}) == 1
assert not bpy.data.libraries
print(f"Verified {len(terrain)} portable race tiles: {sum(len(o.data.polygons) for o in terrain)} exact faces.")
