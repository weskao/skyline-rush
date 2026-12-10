"""Compare the portable layout or standalone kit to the 20 game rail meshes."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

expected = run_path(str(Path(__file__).with_name("build-runtime-bend-rail.py")))["extract"]()
rails = {o.name: o for o in bpy.context.scene.objects if o.name.startswith("Bend rail · ")}
assert len(expected) == len(rails) == 20
for rail in expected:
    obj = rails[f"Bend rail · {rail['from']:04d}–{rail['to']:04d} m"]
    p, f, c = (rail[k] for k in ("p", "f", "c"))
    assert len(obj.data.vertices) * 3 == len(p)
    assert len(obj.data.polygons) * 3 == len(f)
    assert obj["from_m"] == rail["from"] and obj["to_m"] == rail["to"]
    for i, vertex in enumerate(obj.data.vertices):
        x, y, z = p[i * 3:i * 3 + 3]
        expected_position = Vector((x, -z, y))
        assert (obj.matrix_world @ vertex.co - expected_position).length < .001
        got = obj.data.color_attributes["AtlasColor"].data[i].color
        assert max(abs(x - y) for x, y in zip(got[:3], c[i * 3:i * 3 + 3])) < .00002
    assert all(tuple(poly.vertices) == tuple(f[i * 3:i * 3 + 3]) for i, poly in enumerate(obj.data.polygons))
print("20 editable S-bend rails match runtime geometry and color.")
