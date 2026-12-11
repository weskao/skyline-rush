"""Compare the route-layout cliff strips with the exact game data."""
from pathlib import Path
from runpy import run_path

source = Path(__file__).with_name("runtime-curved-cliffs.py")
run_path(str(source))["verify"](in_layout=True)
