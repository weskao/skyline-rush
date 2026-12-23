"""Verify authored branches remain physical only where the game draws a deck."""
from pathlib import Path
import sys

import bpy

track = sys.argv[sys.argv.index("--")+1]
here = Path(__file__).resolve().parent
length, roads, alternates, objects, meshes, gaps = {
    "dune-tempest": (13949, 12, 2, 456, 346, {"canyon-air-crossing": (60, 994.9073)}),
    "skyfall-archipelago": (16462, 8, 0, 1002, 533, {"a-air": (276.0432, 793.6242),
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
if track == "dune-tempest":
    arches = [o for o in placements if o.get("source_file") == "dune-tempest-runtime-arches.blend"]
    assert len(arches) == 4 and len({o.data.materials[0] for o in arches}) == 1
    assert {o["runtime_arch_key"] for o in arches} == {"monumental-stone-ring", "natural-rock-arch", "narrow-canyon-exit", "sunset-finish-stretch"}
    markers = [obj for obj in placements if obj.get("source_file") == "dune-tempest-runtime-basin-markers.blend"]
    assert {obj.name.partition(" · ")[0] for obj in markers} == {"sandstorm-climb", "natural-arch-pass", "stone-ring-outlet"}
    assert len(markers) == 3 and len({o.data for o in markers}) == 3
    assert sorted(len(o.data.polygons) for o in markers) == [42, 42, 84]
    road_assets = [obj for obj in placements if obj.get("source_file") == "dune-tempest-runtime-pavement.blend"]
    assert len(road_assets) == 156 and len({o.data for o in road_assets}) == 100
    assert sum(o["runtime_kind"] == "Dune road" for o in road_assets) == 48
    assert all(o.hide_render and o.display_type == "WIRE" for o in solids)
    talus = [o for o in placements if o.get("source_file") == "dune-tempest-runtime-basin-talus.blend"]
    assert len(talus) == 55 and len({o.data for o in talus}) == 1
    assert {o["basin_talus_index"] for o in talus} == set(range(55))
    names = {"dune-tempest-runtime-terrain.blend", "dune-tempest-runtime-dust-front.blend",
             "dune-tempest-runtime-basin-outcrops.blend", "dune-tempest-runtime-descent-scour.blend"}
    ground = [obj for obj in placements if obj.get("source_file") in names]
    assert len(ground) == len({tuple(obj.location) for obj in ground}) == 205
    fins = [obj for obj in placements if obj.get("source_file") == "dune-tempest-runtime-fins.blend"]
    assert len(fins) == 19
    assert all(len(o.data.vertices) == 40 and o.data.color_attributes.get("AtlasColor") for o in fins)
    basin = [obj for obj in placements if obj.get("source_file") == "dune-tempest-runtime-basin-outcrops.blend"]
    assert len(basin) == 45 and len({tuple(obj.matrix_world.translation) for obj in basin}) == 45
    assert all(obj.name.startswith("Basin outcrop · ") and len(obj.data.vertices) == 625
               and len(obj.data.polygons) == 1152 and obj.data.color_attributes.get("AtlasColor")
               for obj in basin)
if track == "skyfall-archipelago":
    surface = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-pavement.blend"]
    assert len(surface) == 133 and len({o.data for o in surface}) == 63
    assert sum(o["runtime_kind"] == "road" for o in surface) == 50
    assert all(o.hide_render and o.display_type == "WIRE" for o in solids)
    cliffs = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-curved-cliffs.blend"]
    assert len(cliffs) == len({obj.data for obj in cliffs}) == 11
    assert {(obj["source_edge"],obj["source_chunk"]) for obj in cliffs} == {
        ("approach",0),("approach",1),("approach",3),("b-ground",2),("b-ground",3),("midway-two",2),
        ("c-ground",2),("c-ground",3),("c-ground",4),("descent",2),("descent",3)}
    assert all(obj.data.color_attributes.get("AtlasColor") for obj in cliffs)
    clouds = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-cloud-ocean.blend"]
    assert len(clouds) == 96 and len({obj.data for obj in clouds}) == 1
    assert clouds[0].data.color_attributes.get("AtlasCloudRGBA")
    bridges = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-cable-bridge.blend"]
    assert len(bridges) == 426 and len({obj.data for obj in bridges}) == 426
    for span in ("01", "02"):
        members = [obj for obj in bridges if obj.name.startswith(f"{span} · ")]
        assert len(members) == 213
        parts = {"Deck steel": 45, "Pylons": 4, "Anchor sockets": 16, "Stay cables": 16,
                 "Guard rails": 66, "Reflector channels": 40, "Cyan inserts": 18,
                 "Deck lamp lenses": 8}
        for part, count in parts.items():
            assert sum(obj.name.startswith(f"{span} · {part} ") for obj in members) == count
    islands = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-island-strata.blend"]
    flight = [obj for obj in islands if "flight_bank_key" in obj]
    ground = [obj for obj in islands if "flight_bank_key" not in obj]
    shared = {obj.data for obj in islands}
    assert len(islands) == 302 and len(shared) == 4
    assert sorted(sum(obj.data == geo for obj in islands) for geo in shared) == [6, 6, 145, 145]
    assert len(ground) == 290 and len({tuple(obj.matrix_world.translation) for obj in ground}) == 290
    assert len(flight) == 12 and len({obj["flight_bank_key"] for obj in flight}) == 12
    for edge in ("a-air", "b-air", "c-air"):
        members = [obj for obj in flight if f" {edge}:" in obj["flight_bank_key"]]
        assert sorted(len(obj.data.polygons) for obj in members) == [140, 140, 504, 504]
    crags = [obj for obj in ground if obj.name.startswith("Course crag · ")]
    caps = [obj for obj in ground if obj.name.startswith("Course turf cap · ")]
    assert len(crags) == len(caps) == 91
    assert len({obj.data for obj in crags}) == len({obj.data for obj in caps}) == 1
    assert crags[0].data is not caps[0].data
    descent = [obj for obj in ground if "descent_outcrop_key" in obj]
    assert len(descent) == 40 and len({obj["descent_outcrop_key"] for obj in descent}) == 40
    assert sum(obj.data == crags[0].data for obj in descent) == 20
    assert sum(obj.data == caps[0].data for obj in descent) == 20
    tint = caps[0].data.color_attributes["AtlasColor"]
    assert len(tint.data) == len(caps[0].data.vertices)
    assert len({tuple(c.color[:3]) for c in tint.data}) >= 3
    checkpoints = [obj for obj in placements if obj.get("source_file") == "skyfall-runtime-checkpoints.blend"]
    assert {obj.name for obj in checkpoints} == {
        f"Skyfall checkpoint ring {node}-merge" for node in ("a", "b", "c")}
    assert len(checkpoints) == 3 and len({obj.data for obj in checkpoints}) == 1
    assert len({obj.material_slots[0].material for obj in checkpoints}) == 1
assert not bpy.data.libraries
print(f"{track}: {length} m, {len(gaps)} verified open flight gaps, {objects} scenery placements")
