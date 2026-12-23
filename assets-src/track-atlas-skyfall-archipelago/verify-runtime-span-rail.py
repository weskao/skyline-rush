"""Use the shared outer-rail asset tooling for the two lit open spans."""
from pathlib import Path
from runpy import run_path

entry = Path(__file__).with_name("verify-runtime-descent-rail.py")
for edge in ("a-ground", "midway-one"):
    run_path(str(entry))["verify_outer_rail"](edge)
