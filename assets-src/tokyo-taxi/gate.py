"""World-registered silhouette gate of tokyo-taxi.blend against the turnaround mattes (ref/make_mattes.py).

  python3 assets-src/tokyo-taxi/gate.py <out-dir>      (BLENDER_BIN, else the macOS app bundle)

Scales (asset-brief.md SCALE): left.png 171 px/m with the hubs on the contract wheelbase; front.png and rear.png are
scaled so the roof sign top stands as high as in left.png. The ground row is the tyre contact (y .02) plus 0.02 m.
Prints IoU, reference-only and model-only percentages and the ten band width differences per view."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.environ.get("BLENDER_BIN", "/Applications/Blender.app/Contents/MacOS/Blender")
GATE = os.path.join(HERE, "..", "..", ".claude", "skills", "blender-image-to-3d", "scripts", "world_gate.py")
# name: (az, metres per px, axis column, ground row)
VIEWS = {
    "left": (270, 1 / 171, 471.85, 296.4),
    "front": (180, 0.006045, 284.5, 293.3),
    "rear": (0, 0.00609, 288.5, 281.3),
}


def main(out):
    for name, (az, mpp, col, row) in VIEWS.items():
        subprocess.run([BLENDER, "--background", "--factory-startup", "--python", GATE, "--",
                        "--blend", os.path.join(HERE, "tokyo-taxi.blend"), "--out", out, "--collections", "LOW",
                        "--matte", os.path.join(HERE, "ref", name + "_matte.png"), "--az", str(az), "--m-per-px", str(mpp),
                        "--axis-col", str(col), "--ground-row", str(row), "--name", name],
                       check=True, capture_output=True)
        with open(os.path.join(out, "gate_%s.json" % name)) as f:
            d = json.load(f)
        bands = next((d[k] for k in d if "band" in k), [])
        print(name, "iou %.3f ref_only %.1f%% model_only %.1f%%" % (d["iou"], d["ref_only_pct"], d["render_only_pct"]),
              "bands", [round(b, 3) for b in bands])


if __name__ == "__main__":
    main(os.path.abspath(sys.argv[1]))
