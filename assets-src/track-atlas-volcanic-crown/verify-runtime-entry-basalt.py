"""Compare the complete native basalt banks to the rendered terrain buffers."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
records = json.loads(run(
    ['node', str(here / 'export-runtime-basalt.mjs')], cwd=here.parent.parent,
    check=True, capture_output=True, text=True,
).stdout)
banks = {o.name: o for o in bpy.context.scene.objects
         if o.get('source_file') == 'volcanic-crown-runtime-basalt.blend'}
assert len(banks) == len(records) == 48
for row in records:
    name = f"{row['edge']} · {row['index']:02d} · {row['side']} basalt bank"
    bank = banks.pop(name)
    geometry = bank.data
    p, c, f = (row[field] for field in ('points', 'colors', 'faces'))
    for vertex, (x, y, z) in zip(geometry.vertices, zip(p[::3], p[1::3], p[2::3], strict=True), strict=True):
        assert (bank.matrix_world @ vertex.co - Vector((x, -z, y))).length < .002
    colors = geometry.color_attributes['AtlasColor'].data
    for sample, rgb in zip(colors, zip(c[::3], c[1::3], c[2::3], strict=True), strict=True):
        assert max(abs(a - b) for a, b in zip(sample.color[:3], rgb, strict=True)) < 1e-6
    assert [tuple(face.vertices) for face in geometry.polygons] == list(zip(f[::3], f[1::3], f[2::3], strict=True))
assert not banks
print('Verified 48 actual basalt-bank buffers and vertex color sets against the assembled Blender file.')
