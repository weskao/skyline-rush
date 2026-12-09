"""Reopen the portable route composition and verify all native entry groups."""
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(HERE / "monsoon-ruins-route-layout.blend"))
scene = bpy.context.scene
entries = [part for part in scene.objects if part.get("source_file")=="monsoon-runtime-entry-ruins.blend"]
assert len(entries)==27 and len({entry.data for entry in entries})==27
assert {entry["race_station_m"] for entry in entries}==set(range(184,2613,92))
carved = [part for part in entries if part.get("engraved")]
assert {part["race_station_m"] for part in carved}=={368,736,1104,1564,2208}
flat_triangles = min(len(part.data.polygons) for part in entries)
assert all(len(part.data.polygons)==flat_triangles+40 for part in carved)
assert all("AtlasColor" in part.data.color_attributes for part in entries)
assert scene["race_length_m"]==12562
decks = [(obj.get("atlas_kind"),obj.get("from_m"),obj.get("to_m"))
         for obj in scene.objects if str(obj.get("atlas_kind")).startswith("air")]
assert sorted(decks)==[("air_corridor",6562,7306),("air_deck",2643,3889),("air_deck",9276,10422)]
assert not bpy.data.libraries
print("27 original-frame ruin groups with 5 engraved capstones, and the unchanged two air decks and one flight guide.")
