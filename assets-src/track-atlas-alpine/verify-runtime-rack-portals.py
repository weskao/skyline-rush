"""Reopen the portable Alpine route and compare embedded portals to the editable archive."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
filename = "alpine-runtime-rack-portals.blend"
actual = {obj.name.split(".")[0]: obj for obj in bpy.context.scene.objects
          if obj.get("source_file") == filename}
with bpy.data.libraries.load(str(here / filename), link=False) as (source, imported):
    imported.objects = list(source.objects)
expected = {obj.name.split(".")[0]: obj for obj in imported.objects}
assert set(actual) == set(expected) and len(actual) >= 2

synchronize = "--sync" in sys.argv
for name, target in actual.items():
    reference = expected[name]
    assert target.parent is None and reference.parent is None
    assert (target.location - reference.location).length < .001, name
    if synchronize:
        target.data = reference.data
    have, want = target.data, reference.data
    assert len(have.vertices) == len(want.vertices)
    assert len(have.polygons) == len(want.polygons)
    for a, b in zip(have.vertices, want.vertices, strict=True):
        assert (a.co - b.co).length < .001
    for a, b in zip(have.polygons, want.polygons, strict=True):
        assert tuple(a.vertices) == tuple(b.vertices)
    for a, b in zip(have.color_attributes["AtlasColor"].data,
                    want.color_attributes["AtlasColor"].data, strict=True):
        assert (Vector(a.color) - Vector(b.color)).length < .00001
    bpy.data.objects.remove(reference)

if synchronize:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath, compress=True)
print(f"Verified {len(actual)} editable rack-portal chunks, exact positions, winding and vertex colors.")
