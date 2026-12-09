"""Build the portable Dune Tempest graph route review file."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "dune-tempest",
    "title": "Dune Tempest",
    "closeup_title": "Sandstone fin inspection",
    "closeup_station": 4150,
    "closeup_side": -18,
    "archives": [
        ("01 · Cut barriers", "dune-tempest-runtime-cut-barriers.blend"),
        ("02 · Dust-front terraces", "dune-tempest-runtime-dust-front.blend"),
        ("03 · Sandstone fins", "dune-tempest-runtime-fins.blend"),
        ("04 · Sheltered basin outcrops", "dune-tempest-runtime-basin-outcrops.blend"),
        ("05 · Descent wind erosion", "dune-tempest-runtime-descent-scour.blend"),
        ("06 · Remaining world terrain tiles", "dune-tempest-runtime-terrain.blend"),
    ],
})
