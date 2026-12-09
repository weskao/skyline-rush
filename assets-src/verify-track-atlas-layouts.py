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

def runtime_commands(blender, track, root=HERE):
    folder = root / f"track-atlas-{track}"
    blend = folder / f"{track}-route-layout.blend"
    for script in sorted(folder.glob("verify-runtime-*.py")):
        yield script.stem, [blender, "-b", str(blend), "-t", "2",
                            "--python-exit-code", "1", "-P", str(script)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blender", default="blender", help="Executable name or full path (default: blender)")
    parser.add_argument("--runtime", action="store_true",
                        help="Also compare the archived meshes with game geometry (requires Node and repo dependencies)")
    parser.add_argument("tracks", metavar="TRACK", nargs="*", help=f"Omit to verify all. Choices: {', '.join(TRACKS)}")
    args = parser.parse_args()
    pick = tuple(dict.fromkeys(args.tracks)) or TRACKS
    unknown = [track for track in pick if track not in TRACKS]
    if unknown:
        parser.error(f"Unknown atlas track: {', '.join(unknown)}")
    failures, missing = [], []
    checks = 0

    def verify(label, args_):
        try:
            result = run(args_, cwd=HERE.parent)
        except FileNotFoundError:
            parser.exit(2, f"Blender executable was not found: {args.blender}\n")
        if result.returncode:
            failures.append(label)
            return False
        return True

    for track in pick:
        print(f"\n=== {track} ===", flush=True)
        if not verify(track, command(args.blender, track)) or not args.runtime:
            continue
        comparisons = list(runtime_commands(args.blender, track))
        if not comparisons:
            missing.append(track)
        for label, cmd in comparisons:
            print(f"  {label}", flush=True)
            checks += verify(f"{track}/{label}", cmd)
    if failures:
        parser.exit(1, f"\nNative layout checks failed: {', '.join(failures)}\n")
    print(f"\nVerified {len(pick)} native atlas layout(s).")
    if args.runtime:
        print(f"Verified {checks} file-to-runtime comparison(s).")
        if missing:
            print(f"No separate file-to-runtime comparison: {', '.join(missing)}.")


if __name__ == "__main__":
    main()
