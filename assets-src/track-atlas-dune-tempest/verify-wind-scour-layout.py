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
walls = [obj for obj in bpy.context.scene.objects
         if obj.get("source_file") == "dune-tempest-runtime-cut-barriers.blend"]
assert len(walls) == 2
for wall in walls:
    mesh = wall.data
    assert len(mesh.vertices) % 48 == 0
    assert len(mesh.polygons) * 48 == len(mesh.vertices) * 44
    for start in range(0, len(mesh.vertices), 24):
        # The two arms meet at the same front and back vertices.
        points = mesh.vertices
        assert (points[start+14].co-points[start+17].co).length < .0001
        assert (points[start+15].co-points[start+16].co).length < .0001
print(f"{len(positions)} unique editable terrain tiles; flight gap still present")
