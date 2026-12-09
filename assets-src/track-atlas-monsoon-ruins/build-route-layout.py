"""Build the portable Monsoon Ruins measured-route review file."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "monsoon-ruins",
    "title": "Monsoon Ruins",
    "closeup_title": "Waterfall road inspection",
    "closeup_station": 6740,
    "closeup_side": 0,
    "archives": [
        ("01 · Guardian terrace", "monsoon-guardian-race.blend"),
        ("02 · Roadside drains", "monsoon-runtime-rain-drains.blend"),
        ("03 · Waterfall gorge", "monsoon-runtime-waterfall-gorge.blend"),
        ("04 · Ridge undergrowth", "monsoon-runtime-ridge-ferns.blend"),
        ("05 · Skybridge outcrops", "monsoon-runtime-skybridge-outcrops.blend"),
        ("06 · Entrance ruins and lintels", "monsoon-runtime-entry-ruins.blend"),
        ("07 · Roadside valley banks", "monsoon-runtime-valley.blend"),
    ],
})
