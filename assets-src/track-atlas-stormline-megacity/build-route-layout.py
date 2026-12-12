"""Build the portable Stormline Megacity measured-route review file."""
from pathlib import Path
from runpy import run_path

def show_exact_decks(scene):
    # Keep the measured route guides selectable without rendering them over
    # the exact solid slabs imported from the live scene.
    for obj in scene.objects:
        if obj.get("atlas_kind") in {"air_deck", "road"}:
            obj.hide_render = True
            obj.display_type = "WIRE"


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "stormline-megacity",
    "title": "Stormline Megacity",
    "closeup_title": "Floodway inspection",
    "closeup_station": 2480,
    "closeup_side": 0,
    "layout_preview": show_exact_decks,
    "archives": [
        ("01 · Floodway", "stormline-runtime-floodway.blend"),
        ("02 · Substations", "stormline-runtime-substations.blend"),
        ("03 · Editable city tower shells", "stormline-runtime-skyline.blend"),
        ("04 · Exact shortcut decks and warnings", "stormline-runtime-shortcuts.blend"),
        ("05 · Midcity rain shelters", "stormline-runtime-canopies.blend"),
        ("06 · Exact mainline and finish runway", "stormline-runtime-pavement.blend"),
        ("07 · Entry signals and catch basins", "stormline-runtime-entry-streetside.blend"),
        ("08 · Service deck steel parapets", "stormline-runtime-deck-parapets.blend"),
    ],
})
