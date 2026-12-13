"""Build the portable Cosmic Orbit layout from race geometry and authoring kits."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "cosmic",
    "title": "Cosmic Orbit",
    "closeup_title": "Hyperdrive tunnel inspection",
    "closeup_station": 5070,
    "closeup_side": 0,
    "review_fill_energy": 18000,
    "local_landmarks": {"cosmic-runtime-flight-gate.blend": "cosmic-gate"},
    "archives": [
        ("01 · Orbital station panels", "cosmic-orbital-shell.blend"),
        ("02 · Flight gate", "cosmic-runtime-flight-gate.blend"),
        ("03 · Curved hyperdrive shell", "cosmic-runtime-hyperdrive.blend"),
        ("04 · Docking frames", "cosmic-docking-frames.blend"),
        ("05 · Open-deck utility supports", "cosmic-runtime-open-deck.blend"),
        ("06 · Continuous docking runway rails", "cosmic-runtime-docking-rails.blend"),
        ("07 · Elevated open-deck curbs", "cosmic-runtime-open-curbs.blend"),
        ("08 · Flight guide marks", "cosmic-runtime-flight-guides.blend"),
        ("09 · Exterior ring platform", "cosmic-runtime-gantry-platform.blend"),
    ],
})
