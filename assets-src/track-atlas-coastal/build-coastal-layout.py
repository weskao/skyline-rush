"""Build the portable Coastal Horizon layout from the race terrain and wall modules."""
from pathlib import Path
from runpy import run_path
from subprocess import run
from tempfile import TemporaryDirectory

import bpy

here = Path(__file__).resolve().parent
with TemporaryDirectory(prefix='coastal-layout-') as work:
    terrain = Path(work) / 'coastal-route-banks.blend'
    run([bpy.app.binary_path, '-b', '-t', '2', '--python-exit-code', '1', '-P',
         str(here / 'build-runtime-headland-bay.py'), '--', '--full-route', '--output', str(terrain)], check=True)
    run_path(str(here.parent / "assemble-track-layout.py"), init_globals={
        "track_id": "coastal",
        "title": "Coastal Horizon",
        "closeup_title": "Sea wall inspection",
        "closeup_station": 5450,
        "closeup_side": 28,
        "archives": [
            ("01 · Continuous coastal terrain", str(terrain)),
            ("02 · Segmented sea wall", "coastal-runtime-seawall.blend"),
            ("03 · Offshore tidal bluff", "coastal-runtime-tidal-bluff.blend"),
            ("04 · Headland rail anchors", "coastal-runtime-headland-anchors.blend"),
            ("04b · Low windward storm wall", "coastal-runtime-windward-parapet.blend"),
            ("05 · Low dune scrub", "coastal-runtime-bay-scrub.blend"),
            ("06 · Painted bay verge markers", "coastal-runtime-bay-posts.blend"),
            ("07 · Sheltered bay rock foot", "coastal-runtime-bay-bluff.blend"),
        ],
    })
