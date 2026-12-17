"""Check that changed .blend masters are saved in the project's Blender release.

The release is defined once, as BLENDER_VERSION in the repository Makefile. Only
files that differ from the base ref (plus uncommitted edits) are checked; untouched
masters keep whatever version they were last saved in and converge over time.

  make blender-check                      # base: $(BLEND_BASE), default origin/develop
  python3 scripts/assets/check-blend-version.py --files a.blend b.blend
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ZSTD = b"\x28\xb5\x2f\xfd"
GZIP = b"\x1f\x8b"


def makefile_version(makefile=ROOT / "Makefile"):
    match = re.search(r"^BLENDER_VERSION\s*\?=\s*(\S+)", makefile.read_text(), re.M)
    if not match:
        raise SystemExit("Makefile does not define BLENDER_VERSION ?= <major.minor>")
    return match.group(1)


def header(path):
    with open(path, "rb") as handle:
        head = handle.read(4)
        handle.seek(0)
        if head == ZSTD:
            try:
                import zstandard
            except ImportError:
                raise SystemExit("zstandard is needed to read compressed .blend headers (pip install zstandard)")
            return zstandard.ZstdDecompressor().stream_reader(handle).read(17)
        if head[:2] == GZIP:
            import gzip
            return gzip.GzipFile(fileobj=handle).read(17)
        return handle.read(17)


def saved_version(path):
    """Return the saving release as major.minor, e.g. 4.3 or 5.3."""
    data = header(path)
    legacy = re.match(rb"BLENDER[-_][vV](\d)(\d\d)", data)  # Blender 4.x and earlier: BLENDER-v403
    modern = re.match(rb"BLENDER\d\d-\d\d[vV](\d\d)(\d\d)", data)  # Blender 5.x: BLENDER17-01v0503
    found = legacy or modern
    if not found:
        raise ValueError(f"{path}: not a .blend file header {data!r}")
    return f"{int(found.group(1))}.{int(found.group(2))}"


def changed_blends(base):
    def git(*args):
        return subprocess.run(["git", *args], cwd=ROOT, text=True, capture_output=True)
    if git("rev-parse", "--verify", "--quiet", base).returncode:
        raise SystemExit(f"Base ref {base} was not found; pass BLEND_BASE=<ref> (or --base <ref>).")
    # An unchanged scan copied aside while its old path becomes the game master is a C100.
    diff = ("diff", "--find-copies=100%", "--name-only", "--diff-filter=AM")
    names = set(git(*diff, f"{base}...HEAD", "--", "*.blend").stdout.splitlines())
    names |= set(git(*diff, "HEAD", "--", "*.blend").stdout.splitlines())
    return sorted(ROOT / name for name in names)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--version", help="Expected major.minor (default: BLENDER_VERSION in the Makefile)")
    parser.add_argument("--base", default="origin/develop", help="Git ref the changed files are compared with")
    parser.add_argument("--files", nargs="*", help="Check these files instead of the changed ones")
    args = parser.parse_args(argv)
    expected = args.version or makefile_version()
    files = [Path(f) for f in args.files] if args.files is not None else changed_blends(args.base)
    stale = [(f, v) for f in files if (v := saved_version(f)) != expected]
    for path, version in stale:
        print(f"{path}: saved in Blender {version}, expected {expected}")
    print(f"{len(files) - len(stale)}/{len(files)} changed .blend file(s) saved in Blender {expected}.")
    return 1 if stale else 0


if __name__ == "__main__":
    sys.exit(main())
