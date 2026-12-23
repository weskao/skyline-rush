"""Build the portable Monsoon Ruins measured-route review file."""
from pathlib import Path
from runpy import run_path

def wire_guide(obj):
    obj.display_type = "WIRE"
    obj.hide_render = True


def hide_source_template(obj):
    if obj.get("forest_role") == "template":
        obj.hide_set(True)


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "monsoon-ruins",
    "title": "Monsoon Ruins",
    "closeup_title": "Waterfall road inspection",
    "closeup_station": 6740,
    "closeup_side": 0,
    "road_preview": wire_guide,
    "deck_preview": wire_guide,
    "asset_preview": hide_source_template,
    "archives": [
        ("01 · Guardian terrace", "monsoon-guardian-race.blend"),
        ("02 · Roadside drains", "monsoon-runtime-rain-drains.blend"),
        ("03 · Waterfall gorge", "monsoon-runtime-waterfall-gorge.blend"),
        ("04 · Ground-verge undergrowth", "monsoon-runtime-ridge-ferns.blend"),
        ("05 · Skybridge outcrops", "monsoon-runtime-skybridge-outcrops.blend"),
        ("06 · Entrance ruins and lintels", "monsoon-runtime-entry-ruins.blend"),
        ("07 · Roadside valley banks", "monsoon-runtime-valley.blend"),
        ("08 · Exact road and solid decks", "monsoon-runtime-pavement.blend"),
        ("09 · Shared rainforest placement controls", "monsoon-runtime-forest.blend"),
        ("10 · Carved roadside entry portals", "monsoon-runtime-entry-portals.blend"),
        ("11 · River channel and existing puddles", "monsoon-runtime-water.blend"),
        ("12 · Broken courtyard ashlar borders", "monsoon-runtime-courtyard-ashlar.blend"),
        ("13 · Entry fig buttresses", "monsoon-runtime-entry-fig.blend"),
        ("14 · Wet entrance leaf patches", "monsoon-runtime-entry-understory.blend"),
        ("15 · Guardian courtyard approach", "monsoon-runtime-courtyard-approach.blend"),
        ("16 · Broken entrance retaining courses", "monsoon-runtime-entry-retaining-wall.blend"),
        ("17 · Folded leaf patches near finish", "monsoon-runtime-terminal-understory.blend"),
        ("18 · Fallen entry slabs", "monsoon-runtime-entry-slabs.blend"),
        ("19 · Far bank rock face", "monsoon-runtime-bank-skirt.blend"),
    ],
})
