"""Build the portable Stormline Megacity measured-route review file."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "stormline-megacity",
    "title": "Stormline Megacity",
    "closeup_title": "Floodway inspection",
    "closeup_station": 2480,
    "closeup_side": 0,
    "archives": [
        ("01 · Floodway", "stormline-runtime-floodway.blend"),
        ("02 · Substations", "stormline-runtime-substations.blend"),
        ("03 · Editable city tower shells", "stormline-runtime-skyline.blend"),
    ],
})
