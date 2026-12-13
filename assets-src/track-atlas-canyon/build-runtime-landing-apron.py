"""Export the authored Canyon bridge landing shelves from the shared race kit."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "export-classic-scenery.py"),
         init_globals={"track_id":"canyon-apron"})
