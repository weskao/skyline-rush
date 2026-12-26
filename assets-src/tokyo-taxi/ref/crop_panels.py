"""Crops the six panels of the TOK-TAXI-01 turnaround into ref/*.png and prints each car's silhouette box
(run from the repo root):
  python3 assets-src/tokyo-taxi/ref/crop_panels.py

Panel boxes are the grey studio areas between the sheet's white gutters (found by scanning one row and one column
per panel row). The silhouette box is every pixel darker than the backdrop by 40 levels, ignoring the corner labels.
"""
import json
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = os.path.join(HERE, "..", "..", "..", "docs", "designs", "3d-pipeline", "track-profiles", "tokyo", "vehicles",
                     "taxi-turnaround.webp")
NAMES = [["left", "front"], ["right", "rear"], ["top", "front_left_three_quarter"]]


# The 1 px light gutters, measured by brightness profile on the 1536 x 1024 sheet: rows split at y 337 and 665,
# the top two rows at x 967, the bottom row at x 869.
ROWS = [(0, 336), (339, 663), (667, 1024)]
COLS = [[(0, 965), (969, 1536)], [(0, 965), (969, 1536)], [(0, 867), (871, 1536)]]


def main():
    img = Image.open(SHEET).convert("RGB")
    boxes = {}
    for r, (y0, y1) in enumerate(ROWS):
        for c, (x0, x1) in enumerate(COLS[r]):
            name = NAMES[r][c]
            crop = img.crop((x0, y0, x1, y1))
            crop.save(os.path.join(HERE, name + ".png"))
            cp = crop.load()
            bg = cp[crop.width - 4, 4]
            dark = [(x, y) for y in range(crop.height - 45) for x in range(crop.width)
                    if sum(bg) - sum(cp[x, y]) > 120]
            xs, ys = [p[0] for p in dark], [p[1] for p in dark]
            boxes[name] = {"panel": [x0, y0, x1, y1], "silhouette": [min(xs), min(ys), max(xs), max(ys)]}
    print(json.dumps(boxes, indent=1))


main()
