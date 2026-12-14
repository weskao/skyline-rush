"""Make or verify the editable non-colliding fascia from the live game's instance."""
import json
import pathlib
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
if len(argv) not in (2, 3) or (len(argv) == 3 and argv[2] != "--verify-only"):
    raise SystemExit("usage: blender -b -P build-first-landing-fascia.py -- pose.json output.blend [--verify-only]")
data = json.loads(pathlib.Path(argv[0]).read_text())
out = pathlib.Path(argv[1]).resolve()
station = data["fascia"]["at"]
variant = {4880: "first", 5790: "second", 6600: "third"}.get(station)
assert variant is not None, f"Unknown receiving station: {station}"
name = f"{variant.capitalize()} receiving fascia | decorative only"
assert data["units"] == "metres" and data["collision"] is False
assert len(data["vertices"]) == 8 and len(data["faces"]) == 6

if len(argv) == 2:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    group = bpy.data.collections.new(f"Sky Spiral | {variant} receiving fascia")
    scene.collection.children.link(group)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(data["vertices"], [], data["faces"])
    mesh.update()
    part = bpy.data.objects.new(name, mesh)
    group.objects.link(part)
    part["collision"] = False
    part["receiving_station_m"] = float(data["fascia"]["at"])
    side = "second" if data["fascia"].get("slotSide", 0) == 1 else "first"
    part["runtime_owner"] = f"Existing rails batch, {side} parked slot of final gap row"
    bpy.ops.wm.save_as_mainfile(filepath=str(out))

bpy.ops.wm.open_mainfile(filepath=str(out))
part = bpy.data.objects[name]
assert part["collision"] is False or part["collision"] == 0
assert abs(part["receiving_station_m"] - data["fascia"]["at"]) < 1e-6
assert len(part.data.vertices) == 8 and len(part.data.polygons) == 6
assert max((node.co - Vector(pos)).length for node, pos in zip(part.data.vertices, data["vertices"])) < .001
assert [list(p.vertices) for p in part.data.polygons] == data["faces"]
assert bpy.context.scene.unit_settings.system == "METRIC"
assert abs(part.matrix_world.determinant() - 1.0) < 1e-7
print(f"PASS: editable {variant} receiving fascia, exact placement, 8 vertices / 6 faces, no collision")
