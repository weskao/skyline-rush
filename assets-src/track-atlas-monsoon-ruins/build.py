"""Blender entry point for monsoon-ruins. Run with blender -b -t 2 --python <this file>."""
from pathlib import Path
import runpy
import sys

sys.argv.extend(("--", "monsoon-ruins"))
runpy.run_path(str(Path(__file__).resolve().parents[1] / "track-atlas-dune-tempest" / "build.py"), run_name="__main__")
