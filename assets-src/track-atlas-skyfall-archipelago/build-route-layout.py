"""Build the portable Skyfall Archipelago graph route review file."""
from pathlib import Path
from runpy import run_path

def wire_guide(obj):
    obj.display_type = "WIRE"
    obj.hide_render = True


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "skyfall-archipelago",
    "title": "Skyfall Archipelago",
    "closeup_title": "Cable span inspection",
    "closeup_station": 5690,
    "closeup_side": 20,
    "road_preview": wire_guide,
    "archives": [
        ("01 · Cable bridge", "skyfall-runtime-cable-bridge.blend"),
        ("02 · Cascades and cliff lips", "skyfall-runtime-cascades.blend"),
        ("03 · Flight cliff approaches", "skyfall-runtime-flight-cliffs.blend"),
        ("04 · Hanging island strata and turf", "skyfall-runtime-island-strata.blend"),
        ("05 · Raised checkpoint rings", "skyfall-runtime-checkpoints.blend"),
        ("06 · Layered cloud ocean", "skyfall-runtime-cloud-ocean.blend"),
        ("07 · Actual banked pavement and finish runway", "skyfall-runtime-pavement.blend"),
        ("08 · Descent outer rail", "skyfall-runtime-descent-rail.blend"),
        ("09 · Approach outer rail", "skyfall-runtime-approach-rail.blend"),
        ("10 · Curved cliff strata", "skyfall-runtime-curved-cliffs.blend"),
        ("11 · First ground span rail and lamps", "skyfall-runtime-a-ground-rail.blend"),
        ("12 · Cable-bridge approach rail and lamps", "skyfall-runtime-midway-one-rail.blend"),
    ],
})
