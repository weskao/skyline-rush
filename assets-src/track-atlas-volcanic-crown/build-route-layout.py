"""Build the portable Volcanic Crown measured-route review file."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "volcanic-crown",
    "title": "Volcanic Crown",
    "closeup_title": "Lava channel inspection",
    "closeup_station": 8180,
    "closeup_side": 16,
    "archives": [
        ("01 · Basalt cliffs", "volcanic-crown-runtime-basalt.blend"),
        ("02 · Vapour gallery", "volcanic-crown-runtime-gallery.blend"),
        ("03 · Lava banks", "volcanic-crown-runtime-lava-banks.blend"),
        ("04 · Descent kerbs", "volcanic-crown-runtime-descent-kerbs.blend"),
        ("05 · Caldera and magma", "volcanic-crown-runtime-crater.blend"),
    ],
})
