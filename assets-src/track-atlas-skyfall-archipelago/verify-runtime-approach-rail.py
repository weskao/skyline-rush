"""Use the shared outer-rail asset tooling for the Skyfall approach."""
from pathlib import Path
from runpy import run_path

entry = Path(__file__).with_name("verify-runtime-descent-rail.py")
run_path(str(entry))["verify_outer_rail"]("approach")
