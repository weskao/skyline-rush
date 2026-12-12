"""Build the portable Volcanic Crown measured-route review file."""
from pathlib import Path
from runpy import run_path

def wire_guide(obj):
    obj.display_type = "WIRE"
    obj.hide_render = True


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "volcanic-crown",
    "title": "Volcanic Crown",
    "closeup_title": "Lava channel inspection",
    "closeup_station": 8180,
    "closeup_side": 16,
    "road_preview": wire_guide,
    "deck_preview": wire_guide,
    "archives": [
        ("01 · Basalt cliffs", "volcanic-crown-runtime-basalt.blend"),
        ("02 · Vapour gallery", "volcanic-crown-runtime-gallery.blend"),
        ("03 · Lava banks", "volcanic-crown-runtime-lava-banks.blend"),
        ("04 · Descent kerbs", "volcanic-crown-runtime-descent-kerbs.blend"),
        ("05 · Caldera and magma", "volcanic-crown-runtime-crater.blend"),
        ("06 · Exact race road and finish runway", "volcanic-crown-runtime-pavement.blend"),
        ("07 · Continuous terrain and lava ribbons", "volcanic-crown-runtime-valley.blend"),
        ("08 · Basalt arch and warning pylons", "volcanic-crown-runtime-markers.blend"),
    ],
})
