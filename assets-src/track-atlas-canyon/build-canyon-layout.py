"""Build the portable Canyon Skyway layout from the game coordinates and authoring kits."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "canyon",
    "title": "Canyon Skyway",
    "closeup_title": "Bridge gap inspection",
    "archives": [
        ("01 · Entry road cut", "canyon-runtime-entry-cut.blend"),
        ("02 · Broken bridge and ravine", "canyon-runtime-bridge-ravine.blend"),
        ("03 · Hairpin furniture", "canyon-runtime-hairpin-shoulder.blend"),
        ("04 · Hairpin drainage", "canyon-runtime-runoff.blend"),
        ("05 · Final mesa strata", "canyon-runtime-mesa-sweep.blend"),
        ("06 · Right-hand finish shelf", "canyon-runtime-finish-shelf.blend"),
        ("07 · Outer sandstone skyline", "canyon-runtime-escarpment.blend"),
    ],
})
