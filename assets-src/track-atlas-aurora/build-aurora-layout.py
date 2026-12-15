"""Build the portable Aurora Pass layout from the game coordinates and authoring kits."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "aurora",
    "title": "Aurora Pass",
    "closeup_title": "Avalanche shelter inspection",
    "archives": [
        ("01 · Lake-facing road rim", "aurora-runtime-lake-rim.blend"),
        ("02 · Avalanche shelter", "aurora-runtime-gallery.blend"),
        ("02b · Outer snow-rock collar", "aurora-runtime-gallery-ridge.blend"),
        ("03 · Frozen lake review", "aurora-lake-review.blend"),
        ("04 · Hillside fir bands", "aurora-runtime-fir-bands.blend"),
        ("05 · Runout markers", "aurora-runtime-runout-markers.blend"),
        ("06 · Middle route snowbanks", "aurora-runtime-snowbanks.blend"),
        ("07 · Snow bend chevrons", "aurora-runtime-chevrons.blend"),
        ("08 · Lakeside galvanized rail", "aurora-runtime-lake-rail.blend"),
        ("09 · Outer S-bend steel rail", "aurora-runtime-bend-rail.blend"),
    ],
})
