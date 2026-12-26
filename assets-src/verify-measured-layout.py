"""Check native measured-route layouts against the published race windows."""
from collections import Counter
from pathlib import Path
import sys

import bpy

here = Path(__file__).resolve().parent
track = sys.argv[sys.argv.index("--") + 1]
length, parts, meshes, windows = {
    "monsoon-ruins": (12562, 1194, 346, [(2643, 3889, "air_deck"), (6562, 7306, "air_corridor"), (9276, 10422, "air_deck")]),
    "volcanic-crown": (15963, 606, 438, [(1556, 2879, "air_corridor"), (6315, 7847, "air_deck"), (11351, 12828, "air_corridor")]),
    "stormline-megacity": (14458, 1950, 142, [(2026, 3193, "air_deck"), (6418, 7068, "air_deck"), (11411, 12089, "air_corridor")]),
    "frostbite-canyon": (13799, 1938, 232, [(3234, 3602, "air_deck"), (6235, 6724, "air_span"), (8752, 9297, "air_deck")]),
}[track]
bpy.ops.wm.open_mainfile(filepath=str(here / f"track-atlas-{track}" / f"{track}-route-layout.blend"))
scene = bpy.context.scene
assert scene.unit_settings.system == "METRIC" and scene["race_length_m"] == length
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert (road["from_m"], road["to_m"]) == (0, length + 220)
assert all(face.normal.z > 0 for face in road.data.polygons)
for i in range(0, len(road.data.vertices), 2):
    a, b = road.data.vertices[i:i + 2]
    width = road.data.attributes["RaceWidthM"].data[i].value
    assert 12 <= width <= 48 and abs((b.co-a.co).length-width) < .002
branches = [obj for obj in scene.objects if obj.get("atlas_kind", "").startswith("air_")]
assert sorted((obj["from_m"], obj["to_m"], obj["atlas_kind"]) for obj in branches) == windows
assert all(abs((obj.data.vertices[1].co - obj.data.vertices[0].co).length - 6) < .002 for obj in branches)
assets = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
actual = (len(assets), len({obj.data for obj in assets}))
assert actual == (parts, meshes), f"{track}: portable placements/meshes {actual}, expected {(parts, meshes)}"
if track == "monsoon-ruins":
    guardian = [o for o in assets if o.get("source_file") == "monsoon-guardian-race.blend"]
    backing, = (o for o in guardian if "guardian fractured backing" in o.name)
    assert len(guardian) == 31 and len(backing.data.polygons) == 108
    assert "AtlasColor" in backing.data.color_attributes
    undergrowth = [o for o in assets if o.get("source_file") == "monsoon-runtime-entry-understory.blend"]
    assert sorted(o["runtime_station_m"] for o in undergrowth) == [500,513,534,570,588,620,654,702]
    assert all(len(o.data.vertices)==25 and len(o.data.polygons)==20 and "AtlasColor" in o.data.color_attributes for o in undergrowth)
    assert len({o.data.materials[0] for o in undergrowth})==1
    roots = [o for o in assets if o.get("source_file") == "monsoon-runtime-entry-fig.blend"]
    assert len(roots) == 2
    slabs = [o for o in assets if o.get("source_file") == "monsoon-runtime-entry-slabs.blend"]
    assert sorted(o["runtime_station_m"] for o in slabs) == [88,164,448,776,1096,1360,1668,2096,2412]
    skirt = [o for o in assets if o.get("source_file") == "monsoon-runtime-bank-skirt.blend"]
    assert len(skirt) == 6 and all("AtlasColor" in o.data.color_attributes for o in roots + slabs + skirt)
    wall = [o for o in assets if o.get("source_file") == "monsoon-runtime-entry-retaining-wall.blend"]
    assert sorted(o["runtime_station_m"] for o in wall)==[1185,1222]
    assert all(len(o.data.polygons)==100 and "AtlasColor" in o.data.color_attributes for o in wall)
    assert len({o.data.materials[0] for o in wall})==1
    approach = [o for o in assets if o.get("source_file") == "monsoon-runtime-courtyard-approach.blend"]
    assert sorted(o["runtime_station_m"] for o in approach) == [5038,5098,5168]
    assert sum(len(o.data.polygons) for o in approach)==320
    assert all("AtlasColor" in o.data.color_attributes for o in approach)
    courtyard = [o for o in assets if o.get("source_file") == "monsoon-runtime-courtyard-ashlar.blend"]
    assert sorted(o["runtime_station_m"] for o in courtyard) == [5184, 5229, 5288, 5326, 5368]
    right_stair, = (o for o in courtyard if o["runtime_station_m"] == 5368)
    assert len(right_stair.data.polygons) == 260 and "AtlasColor" in right_stair.data.color_attributes
    water = [o for o in assets if o.get("source_file") == "monsoon-runtime-water.blend"]
    assert len(water) == 16 and len({o.data for o in water}) == 11
    assert sum(o["runtime_water_kind"] == "monsoon-running-river" for o in water) == 10
    assert len({o.data.materials[0] for o in water}) == 1
    portals = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-entry-portals.blend"]
    assert sorted(o["runtime_station_m"] for o in portals) == [144, 538, 806, 1310]
    assert all(len(o.data.polygons) == 148 for o in portals)
    assert len({o.data.materials[0] for o in portals}) == 1
    forest = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-forest.blend"]
    assert len(forest) == 6
    for role in ("trunk", "canopy", "crown"):
        control, = (o for o in forest if o["forest_kind"] == role and o["forest_role"] == "placement")
        assert len(control.data.vertices) == 5017 and len(control.modifiers) == 1
        assert {"RaceRotation", "RaceScale", "RaceChunk", "RaceTreeID"} <= set(control.data.attributes.keys())
    pavement = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-pavement.blend"]
    mainline = [obj for obj in pavement if obj.get("runtime_kind") == "road"]
    decks = [obj for obj in pavement if obj.get("runtime_kind") == "solid_deck"]
    assert len(mainline) == 59 and len(decks) == 2
    assert len({obj.data.materials[0] for obj in pavement}) == 2
    assert {obj["runtime_from_m"] for obj in mainline} == set(range(0, 14000, 240))
    assert all("RaceWetFilmUV" in obj.data.uv_layers for obj in mainline)
    assert sorted((obj["runtime_from_m"],obj["runtime_to_m"]) for obj in decks) == [(2643,3889),(9276,10422)]
    assert road.hide_render and all(obj.hide_render for obj in branches)
    banks = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-valley.blend"]
    assert len(banks) == 118 and len({obj.data for obj in banks}) == 118
    assert sum(len(obj.data.polygons) for obj in banks) == 33624
    assert len({obj.data.materials[0] for obj in banks}) == 1
    ruins = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-entry-ruins.blend"]
    assert len(ruins) == 27 and len({o.data for o in ruins}) == 27
    assert {o["race_station_m"] for o in ruins if o.get("engraved")} == {368, 736, 1104, 1564, 2208}
    drains = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-rain-drains.blend"]
    ferns = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-ridge-ferns.blend"]
    assert len(drains) == 28 and len({obj.data for obj in drains}) == 28
    assert all("AtlasColor" in obj.data.color_attributes for obj in drains)
    assert len(ferns) == 844 and len({obj.data for obj in ferns}) == 1
    assert len(ferns[0].data.polygons) == 10
    outcrops = [obj for obj in assets if obj.get("source_file") == "monsoon-runtime-skybridge-outcrops.blend"]
    assert len(outcrops) == 5 and all(len(obj.data.polygons) == 28 for obj in outcrops)
    assert all("AtlasColor" in obj.data.color_attributes for obj in outcrops)
    # All finite tiles now reuse the same grounded broadleaf model, including the runout.
    detailed = {240, 480, 720, 960, 1200, 1440, 9360, 9600, 9840, 10320, 10560,
                10800, 11040, 11280, 11520, 11760, 12000}
    assert Counter(obj["chunk_start_m"] for obj in ferns) == Counter(
        {station: 20 if station in detailed else 12 for station in range(0, 14000, 240)})

if track == "stormline-megacity":
    parapets = [o for o in assets if o.get("source_file") == "stormline-runtime-deck-parapets.blend"]
    assert len(parapets) == len({obj["runtime_parapet_key"] for obj in parapets}) == 23
    assert len({obj.data for obj in parapets}) == 23
    assert {o["runtime_parapet_key"] for o in parapets} == {
        f"stormline:chunk:{edge}:{start}"
        for edge, stop in (("hairpin-east", 1800), ("downcity-s", 1500), ("hairpin-west", 2400), ("north-arterial", 1200))
        for start in range(0, stop, 300)
    }
    assert all("AtlasColor" in obj.data.color_attributes for obj in parapets)
    fronts = [obj for obj in assets if obj.get("source_file") == "stormline-runtime-entry-streetside.blend"]
    assert len(fronts) == 199 and len({obj.data for obj in fronts}) == 1
    # Nine pieces: a pod, or a collector and the signal facing it. Eight: an outlet. Twelve: an outlet and a signal.
    assert Counter(Counter((o["race_edge_id"], o["edge_station_m"]) for o in fronts).values()) == {9: 11, 8: 8, 12: 3}
    assert sum(bool(o["entry_block_outlet"]) for o in fronts) == 113
    native = [o for o in assets if o.get("source_file") == "stormline-runtime-pavement.blend"]
    assert len(native) == 236 and len({o.data for o in native}) == 111
    assert sum(o["runtime_kind"] == "road" for o in native) == 53
    assert sum(o["runtime_kind"] == "lane-guides" for o in native) == 53
    assert len({o.data for o in native if o["runtime_kind"] == "road-runout-marks"}) == 1
    assert road.hide_render
    shelters = [obj for obj in assets if obj.get("source_file") == "stormline-runtime-canopies.blend"]
    assert len(shelters) == 99 and len({o.data for o in shelters}) == 1
    assert len({(o["race_edge_id"], o["edge_station_m"]) for o in shelters}) == 9
    exact = [obj for obj in assets if obj.get("source_file") == "stormline-runtime-shortcuts.blend"]
    decks = [obj for obj in exact if obj["runtime_kind"] == "solid_deck"]
    pylons = [obj for obj in exact if obj["runtime_kind"] == "warning_pylon"]
    assert len(decks) == 2 and len(pylons) == 25 and len({obj.data for obj in pylons}) == 1
    assert sorted((obj["runtime_from"], obj["runtime_to"]) for obj in decks) == [(2026, 3193), (6418, 7068)]
    assert all(obj.hide_render for obj in branches if obj["atlas_kind"] == "air_deck")
if track == "volcanic-crown":
    gallery = [o for o in assets if o.get("source_file") == "volcanic-crown-runtime-gallery.blend"]
    assert len(gallery) == len({o.data for o in gallery}) == 51
    backing = {o["runtime_gallery_key"]: o for o in gallery
               if o["runtime_gallery_key"].split("|")[-1] in {"211a1b", "2d2221", "42302b"}}
    assert set(backing) == {f"{m}|left|{color}" for m in (960, 1200, 1440, 1680)
                            for color in ("211a1b", "2d2221", "42302b")}
    assert sum(len(o.data.polygons) for o in backing.values()) == 360
    curb = {"423532", "55443c", "342a2b"}
    assert {o["runtime_gallery_key"] for o in gallery if o["runtime_gallery_key"].split("|")[-1] in curb} == {f"1200|right|{c}" for c in curb}
    markers = [o for o in assets if o.get("source_file") == "volcanic-crown-runtime-markers.blend"]
    assert len(markers) == 46 and len({o.data for o in markers}) == 3
    assert sum(o["runtime_kind"] == "visible-shortcut-pylons" for o in markers) == 43
    valley = [o for o in assets if o.get("source_file") == "volcanic-crown-runtime-valley.blend"]
    assert len(valley) == 150 and len({o.data for o in valley}) == 150
    assert sum(o["runtime_valley_side"] == "lava" for o in valley) == 71
    assert len({o.data.materials[0] for o in valley}) == 3
    pavement = [o for o in assets if o.get("source_file") == "volcanic-crown-runtime-pavement.blend"]
    assert len(pavement) == 272 and len({o.data for o in pavement}) == 147
    assert sum(o["runtime_kind"] == "physical-road" for o in pavement) == 71
    assert sum(o["runtime_kind"] == "basalt-road-foundation" for o in pavement) == 71
    assert road.hide_render and all(o.hide_render for o in branches)
    caldera = {obj["runtime_name"]: obj for obj in assets if obj.get("source_file") == "volcanic-crown-runtime-crater.blend"}
    wall, magma = (caldera[name] for name in ("volcano-crater", "crater-lava"))
    assert len(wall.data.polygons) == 672 and len(magma.data.polygons) == 48
    assert len(wall.data.color_attributes["AtlasColor"].data) == len(wall.data.vertices)
    assert magma.get("static_preview_of")
if track == "frostbite-canyon":
    horizons=[o for o in assets if o.get("source_file")=="frostbite-runtime-basin-horizon.blend"]
    assert len(horizons)==6 and len({o.get("runtime_horizon_tile") for o in horizons})==6
    assert all(len(o.data.vertices)==72 and len(o.data.polygons)==140 and "AtlasColor" in o.data.color_attributes for o in horizons)
    basin = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-basin-ice.blend"]
    assert len(basin) == len({o.data for o in basin}) == 7
    assert sum(len(o.data.vertices) for o in basin) == 675
    assert sum(len(o.data.polygons) for o in basin) == 1035
    assert len({o.material_slots[0].material for o in basin}) == 1
    ledges = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-cliff-terraces.blend"]
    assert len(ledges) == 37 and sum(len(o.data.vertices) for o in ledges) == 9755
    assert sum(o.name.startswith("Hairpin ice band") for o in ledges) == 15
    hairpin = next(o for o in ledges if "left approach" in o.name)
    assert len(hairpin.data.vertices) == 64 and len(hairpin.data.polygons) == 98
    slate = next(o for o in ledges if "layered slate" in o.name)
    assert len(slate.data.vertices) == 77 and len(slate.data.polygons) == 120
    assert all(o.data.uv_layers.get("Runtime cliff shear") for o in ledges)
    landmarks = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-landmarks.blend"]
    assert len(landmarks) == 1317 and len({obj.data for obj in landmarks}) == 5
    for kind, count in (("Mainline reflector", 1160), ("Cyan crystal field", 154)):
        linked = [obj for obj in landmarks if obj["runtime_landmark"] == kind]
        assert len(linked) == count and len({obj.data for obj in linked}) == 1
    bridges = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-shortcuts.blend"]
    assert len(bridges) == 395 and len({o.data for o in bridges}) == 18
    assert {o["runtime_key"] for o in bridges if o["runtime_key"].endswith("|shortcut-ice-decks")} == {
        "3234|shortcut-ice-decks", "6235|shortcut-ice-decks", "8752|shortcut-ice-decks"
    }
    assert all(obj.hide_render and obj.display_type == "WIRE" for obj in branches)
    pavement = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-road.blend"]
    assert len(pavement) == 52 and road.hide_render and road.display_type == "WIRE"
    for kind in ("race-road", "road-paint"):
        assert {o["runtime_station_m"] for o in pavement if o["runtime_kind"] == kind} == set(range(0, 15001, 600))
    terrain = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-terrain.blend"]
    assert len(terrain) == 87 and len({obj["runtime_tile"] for obj in terrain}) == 87
    assert all(len(obj.data.vertices) == 441 and len(obj.data.polygons) == 800 for obj in terrain)
    markers = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-runout-markers.blend"]
    assert len(markers) == 18 and len({obj.data for obj in markers}) == 1
    assert {obj["runout_offset_m"] for obj in markers} == set(range(24, 217, 24))
    anchors = [obj for obj in assets if obj.get("source_file") == "frostbite-runtime-shoulder-anchors.blend"]
    assert len(anchors) == 14 and len({obj.data for obj in anchors}) == 14
    assert sorted(obj["anchor_station_m"] for obj in anchors) == [4390,4390,5350,5350,5925,5925,6990,6990,7660,7660,8900,8900,9630,9630]
    assert all(len(obj.data.vertices) == 16 and len(obj.data.polygons) == 20 for obj in anchors)
    assert all("AtlasColor" in obj.data.color_attributes for obj in anchors)
assert len([obj for obj in scene.objects if obj.get("atlas_kind") == "station"]) == 4
assert not bpy.data.libraries
print(f"{track}: {length} m, all 3 shortcuts, {parts} placements/{meshes} reusable meshes")
