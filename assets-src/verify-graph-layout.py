"""Verify authored branches remain physical only where the game draws a deck."""
from pathlib import Path
import sys

import bpy

track = sys.argv[sys.argv.index("--")+1]
here = Path(__file__).resolve().parent
length, roads, alternates, objects, meshes, gaps = {
    "dune-tempest": (13949, 12, 2, 51, 51, {"canyon-air-crossing": (60, 994.9073)}),
    "skyfall-archipelago": (16462, 8, 0, 446, 375, {"a-air": (276.0432, 793.6242),
              "b-air": (156.2394, 555.5177), "c-air": (296.9673, 915.6493)}),
}[track]
bpy.ops.wm.open_mainfile(filepath=str(here / f"track-atlas-{track}" / f"{track}-route-layout.blend"))
scene = bpy.context.scene
assert scene.unit_settings.system == "METRIC" and scene["race_length_m"] == length
assert sum(obj.get("atlas_kind") == "road" for obj in scene.objects) == roads
assert sum(obj.get("atlas_kind") == "alt_road" for obj in scene.objects) == alternates
for edge, (from_m, to_m) in gaps.items():
    solid = sorted((obj["from_m"], obj["to_m"]) for obj in scene.objects
                   if obj.get("atlas_kind") == "air_pad" and obj.get("edge_id") == edge)
    assert len(solid) == 2 and solid[0][0] == 0
    assert abs(solid[0][1]-from_m) < .002 and abs(solid[1][0]-to_m) < .002
    guide, = (obj for obj in scene.objects if obj.get("atlas_kind") == "air_gap" and obj.get("edge_id") == edge)
    assert guide.type == "CURVE" and guide.hide_render
    assert abs(guide["from_m"]-from_m) < .002 and abs(guide["to_m"]-to_m) < .002
solids = [obj for obj in scene.objects if obj.get("atlas_kind") in {"road", "alt_road", "air_pad"}]
assert all(abs((obj.data.vertices[1].co-obj.data.vertices[0].co).length-
               obj.data.attributes["RaceWidthM"].data[0].value) < .002 for obj in solids)
placements = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len(placements) == objects and len({obj.data for obj in placements}) == meshes
if track == "skyfall-archipelago":
    bridges = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-cable-bridge.blend"]
    assert len(bridges) == 362 and len({obj.data for obj in bridges}) == 362
    for span in ("01", "02"):
        members = [obj for obj in bridges if obj.name.startswith(f"{span} · ")]
        assert len(members) == 181
        parts = {"Deck steel": 45, "Pylons": 4, "Anchor sockets": 16, "Stay cables": 16,
                 "Guard rails": 50, "Reflector channels": 32, "Cyan inserts": 18}
        for part, count in parts.items():
            assert sum(obj.name.startswith(f"{span} · {part} ") for obj in members) == count
    islands = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-island-strata.blend"]
    shared = {obj.data for obj in islands}
    assert len(islands) == 68 and len(shared) == 2
    assert all(sum(obj.data == geo for obj in islands) == 34 for geo in shared)
    assert len({tuple(obj.matrix_world.translation) for obj in islands}) == 68
    checkpoints = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-checkpoints.blend"]
    assert len(checkpoints) == 4 and len({obj.data for obj in checkpoints}) == 1
    assert len({obj.material_slots[0].material for obj in checkpoints}) == 2
assert not bpy.data.libraries
print(f"{track}: {length} m, {len(gaps)} verified open flight gaps, {objects} scenery placements")
