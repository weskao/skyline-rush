"""Verify the editable Dune rock zones share no overlapping terrain tiles."""
from pathlib import Path
import bpy

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "dune-tempest-route-layout.blend"))
assert not bpy.data.libraries
existing = bpy.data.collections["02 · Dust-front terraces"]
descent = bpy.data.collections["05 · Descent wind erosion"]
basin = bpy.data.collections["04 · Sheltered basin outcrops"]
assert len(existing.all_objects) >= 25 and len(descent.all_objects) >= 15
positions = set()
for seq in (existing, descent, basin):
    for obj in seq.all_objects:
        assert obj.type == 'MESH' and len(obj.data.vertices) == 625
        assert len(obj.data.polygons) == 1152
        assert "AtlasColor" in obj.data.color_attributes
        p = tuple(obj.location)
        assert p not in positions, "A terrain tile was included twice"
        positions.add(p)
assert any(x.get("atlas_kind")=="air_gap" for x in bpy.context.scene.objects)
print(f"{len(positions)} unique editable terrain tiles; flight gap still present")
