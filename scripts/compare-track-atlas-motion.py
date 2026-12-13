"""Compare normal and reduced-motion frames from four matching fixed-pose captures."""
import argparse
import json
from math import isfinite
from pathlib import Path
import re

from PIL import Image, ImageChops

SETTING_KEYS = ("id","viewport","quality","lane","altitude","camera","orbitDegrees",
                "deviceScaleFactor","runout","depthMethod")
OPTIONAL_SETTINGS = {"orbitDegrees":0,"runout":False}


def number(value):
    return type(value) in (float,int) and isfinite(value)


def load_capture(directory, motion):
    data = json.loads((directory / "fixed-poses.json").read_text())
    track = data.get("id")
    if not isinstance(track,str) or not re.fullmatch(r"[a-z0-9-]+",track):
        raise ValueError(f"{directory}: invalid track ID")
    if data.get("motion") != motion or data.get("errors") != []:
        raise ValueError(f"{directory}: wrong motion setting or browser errors")
    if data.get("depthMethod") != "direct" or data.get("camera") != "chase":
        raise ValueError(f"{directory}: matching direct-depth chase camera captures are required")
    settings = {key:data[key] if key in data else OPTIONAL_SETTINGS[key] for key in SETTING_KEYS}
    clock_type = "absoluteTime" if data.get("absoluteTime") is not None else "timeOffset"
    clock = data.get(clock_type)
    if not number(clock) or clock < 0:
        raise ValueError(f"{directory}: missing or invalid clock")
    poses = {}
    for row in data.get("poses",[]):
        m = row.get("metres")
        if not number(m) or not 0 <= m <= 20000 or m in poses:
            raise ValueError(f"{directory}: missing, repeated or invalid fixed metres")
        if row.get("glError") != 0:
            raise ValueError(f"{directory}: WebGL error at {m} m")
        if any(row.get(k)!=settings[k] for k in ("quality","camera","lane","altitude")):
            raise ValueError(f"{directory}: mismatched pose camera settings at {m} m")
        wheel = row.get("wheels") or {}
        if wheel.get("wheels") != 4 or wheel.get("hits") != [] or not number(wheel.get("surfaces")) or wheel["surfaces"] <= 0:
            raise ValueError(f"{directory}: invalid wheel probes at {m} m")
        depth = row.get("depth") or {}
        counts = [depth.get(k) for k in ("expected","visible","missing")]
        if any(type(n) is not int or n < 0 for n in counts) or not counts[0] or counts[0] != counts[1]+counts[2]:
            raise ValueError(f"{directory}: invalid car depth at {m} m")
        if "runoutMetres" in row:
            end, error = row["runoutMetres"], row.get("runoutPositionError")
            if not settings["runout"] or not number(end) or end <= 0 or not number(error) or not 0 <= error <= .2:
                raise ValueError(f"{directory}: unverified after-finish pose at {m} m")
        poses[m] = row.get("runoutMetres")
    if not poses:
        raise ValueError(f"{directory}: no fixed metres")
    shots = {}
    for path in directory.glob(f"{track}-*.png"):
        try:
            m = float(path.stem[len(track)+1:])
        except ValueError:
            continue
        if m in poses:
            if m in shots:
                raise ValueError(f"{directory}: multiple fixed images at {m} m")
            shots[m] = path
    if shots.keys() != poses.keys():
        raise ValueError(f"{directory}: missing fixed-pose PNG for some metres")
    return settings, clock_type, clock, poses, shots


def image_pair(left, right, threshold):
    with Image.open(left) as a, Image.open(right) as b:
        if a.size != b.size:
            raise ValueError(f"Image dimensions differ: {left.name}")
        red,green,blue = ImageChops.difference(a.convert("RGB"),b.convert("RGB")).split()
        peak = ImageChops.lighter(ImageChops.lighter(red,green),blue)
    bins = peak.histogram()
    upper = peak.crop((0,0,peak.width,peak.height//2)).histogram()
    return {"any":sum(bins[1:]),"strong":sum(bins[threshold+1:]),
            "upperStrong":sum(upper[threshold+1:])}, peak.size


def compare(normal_early, normal_late, reduce_early, reduce_late, threshold=5):
    if type(threshold) is not int or not 0 <= threshold <= 255:
        raise ValueError("threshold must be from 0 to 255")
    normal_a,normal_b,reduce_a,reduce_b = captures = [
        load_capture(directory,motion) for directory,motion in
        zip((normal_early,normal_late,reduce_early,reduce_late),("no-preference","no-preference","reduce","reduce"),strict=True)]
    setting,kind,first,poses,_ = normal_a
    for s,k,_,p,_ in captures[1:]:
        mismatch = [key for key in SETTING_KEYS if s[key]!=setting[key]]
        if mismatch:
            raise ValueError("Mismatched camera/render settings: "+", ".join(mismatch))
        if k != kind:
            raise ValueError("Cannot mix absolute and relative clocks")
        if poses != p:
            raise ValueError("Mismatched fixed metres or after-finish locations")
    last = normal_b[2]
    if last <= first or reduce_a[2]!=first or reduce_b[2]!=last:
        raise ValueError("Normal and reduced clock pairs must match and move forward")
    results, dimensions = [], None
    for m,after_finish in sorted(poses.items()):
        normal,normal_size = image_pair(normal_a[4][m],normal_b[4][m],threshold)
        reduced,reduced_size = image_pair(reduce_a[4][m],reduce_b[4][m],threshold)
        dimensions = dimensions or normal_size
        if dimensions != normal_size or dimensions != reduced_size:
            raise ValueError("Mismatched PNG dimensions across the captures")
        row = {"metres":m,"normal":normal,"reduced":reduced}
        if after_finish is not None:
            row["runoutMetres"] = after_finish
        results.append(row)
    return {"source":"fixed-pose-render","settings":setting,"clock":{"type":kind,"seconds":[first,last]},
            "imageSize":list(dimensions),"strongThreshold":threshold,"poses":results,
            "reducedPixelIdentical":all(row["reduced"]["any"]==0 for row in results)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--normal", type=Path, nargs=2, required=True, metavar=("EARLY","LATE"))
    parser.add_argument("--reduced", type=Path, nargs=2, required=True, metavar=("EARLY","LATE"))
    parser.add_argument("--threshold", type=int, default=5, help="Strictly greater RGB-channel difference")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--require-reduced-still", action="store_true")
    args = parser.parse_args()
    try:
        report = compare(*args.normal,*args.reduced,threshold=args.threshold)
        output = json.dumps(report, indent=2)
        if args.output:
            args.output.write_text(output+"\n")
        else:
            print(output)
    except (OSError,ValueError,KeyError,TypeError) as exc:
        parser.exit(1, f"{exc}\n")
    if args.require_reduced_still and not report["reducedPixelIdentical"]:
        parser.exit(1, "Reduced-motion captures differ; inspect the report.\n")


if __name__ == "__main__":
    main()
