"""Blender entry point for skyfall-archipelago. Run with blender -b -t 2 --python <this file>."""
from pathlib import Path
import runpy
import sys

sys.argv.extend(("--", "skyfall-archipelago"))
runpy.run_path(str(Path(__file__).resolve().parents[1] / "track-atlas-dune-tempest" / "build.py"), run_name="__main__")
