"""Run the native, route-aware Blender checks for any of the twelve atlas tracks."""
import argparse
from pathlib import Path
from subprocess import run

HERE = Path(__file__).resolve().parent
DIRECT = ("alpine", "aurora", "canyon", "coastal", "cosmic", "taipei")
GRAPH = ("dune-tempest", "skyfall-archipelago")
MEASURED = ("frostbite-canyon", "monsoon-ruins", "stormline-megacity", "volcanic-crown")
TRACKS = (*DIRECT, *GRAPH, *MEASURED)


def command(blender, track):
    if track in DIRECT:
        script = HERE / f"track-atlas-{track}" / f"verify-{track}-layout.py"
        args = []
    else:
        family = "graph" if track in GRAPH else "measured"
        script = HERE / f"verify-{family}-layout.py"
        args = ["--", track]
    return [blender, "-b", "-t", "2", "--python-exit-code", "1", "-P", str(script), *args]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blender", default="blender", help="Executable name or full path (default: blender)")
    parser.add_argument("tracks", metavar="TRACK", nargs="*", help=f"Omit to verify all. Choices: {', '.join(TRACKS)}")
    args = parser.parse_args()
    pick = tuple(dict.fromkeys(args.tracks)) or TRACKS
    unknown = [track for track in pick if track not in TRACKS]
    if unknown:
        parser.error(f"Unknown atlas track: {', '.join(unknown)}")
    failures = []
    for track in pick:
        print(f"\n=== {track} ===", flush=True)
        try:
            result = run(command(args.blender, track), cwd=HERE.parent)
        except FileNotFoundError:
            parser.exit(2, f"Blender executable was not found: {args.blender}\n")
        if result.returncode:
            failures.append(track)
    if failures:
        parser.exit(1, f"\nNative layout checks failed: {', '.join(failures)}\n")
    print(f"\nVerified {len(pick)} native atlas layout(s).")


if __name__ == "__main__":
    main()
