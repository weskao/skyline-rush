"""Build the portable Dune Tempest graph route review file."""
from pathlib import Path
from runpy import run_path

def wire_guide(obj):
    obj.display_type = "WIRE"
    obj.hide_render = True


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "dune-tempest",
    "title": "Dune Tempest",
    "closeup_title": "Sandstone fin inspection",
    "closeup_station": 4150,
    "closeup_side": -18,
    "road_preview": wire_guide,
    "archives": [
        ("01 · Cut barriers", "dune-tempest-runtime-cut-barriers.blend"),
        ("02 · Dust-front terraces", "dune-tempest-runtime-dust-front.blend"),
        ("03 · Sandstone fins", "dune-tempest-runtime-fins.blend"),
        ("04 · Sheltered basin outcrops", "dune-tempest-runtime-basin-outcrops.blend"),
        ("05 · Descent wind erosion", "dune-tempest-runtime-descent-scour.blend"),
        ("06 · Remaining world terrain tiles", "dune-tempest-runtime-terrain.blend"),
        ("07 · Exact road, shoulders and finish runway", "dune-tempest-runtime-pavement.blend"),
        ("08 · Race arches and stone ring", "dune-tempest-runtime-arches.blend"),
        ("10 · Basin direction markers", "dune-tempest-runtime-basin-markers.blend"),
        ("11 · Basin sandstone talus", "dune-tempest-runtime-basin-talus.blend"),
        ("12 · Verge broken sandstone", "dune-tempest-runtime-verge-rubble.blend"),
    ],
})
