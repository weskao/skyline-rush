"""Export the editable outer S-bend segments using the same steel as the lake rail."""
from pathlib import Path
from runpy import run_path

lake = run_path(str(Path(__file__).with_name("build-runtime-lake-rail.py")))
SOURCE = lake["SOURCE"].replace("createAuroraLakeRailGeometry", "createAuroraBendRailGeometry")


def extract():
    return lake["extract"](SOURCE)


if __name__ == "__main__":
    lake["build"](SOURCE, "Bend rail", "aurora-runtime-bend-rail.blend")
