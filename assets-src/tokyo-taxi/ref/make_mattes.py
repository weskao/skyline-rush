"""Clean silhouette mattes for world_gate.py from the cropped turnaround panels (crop_panels.py).

Background = the light grey backdrop flood-filled in from the panel border over pixels brighter than BRIGHT (summed
RGB) and not warm (the lit roof sign is r - b > WARM), so the car's chrome highlights and lit lamps stay inside the silhouette. The panel label and the
soft floor shadow are cut by a row limit: nothing below the tyre contact row is kept. Writes ref/<view>_matte.png
(RGBA, alpha = car) and prints each matte's box, which asset-brief.md records.

  python3 assets-src/tokyo-taxi/ref/make_mattes.py
"""
import os
from collections import deque

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BRIGHT, WARM = 420, 30   # backdrop sums 560-620 with a gradient; the black body stays under 300
POCKET = 1500


def backdrop(c):
    return sum(c) >= BRIGHT and c[0] - c[2] <= WARM


# view: last row that belongs to the car (tyre contact), measured on the panel.
VIEWS = {"left": 293, "front": None, "rear": None}


def matte(name, ground):
    im = Image.open(os.path.join(HERE, name + ".png")).convert("RGB")
    w, h = im.size
    px = im.load()
    bg = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        q.extend([(0, y), (w - 1, y)])
    while q:
        x, y = q.popleft()
        if bg[y][x]:
            continue
        c = px[x, y]
        if not backdrop(c):
            continue
        bg[y][x] = True
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx]:
                q.append((nx, ny))
    # Backdrop the floor shadow seals off (between the tyres, under the sills): large bright pockets, unlike the
    # chrome highlights and lamps inside the body, which stay under POCKET pixels.
    seen = [[False] * w for _ in range(h)]
    for sy in range(h):
        for sx in range(w):
            if bg[sy][sx] or seen[sy][sx] or not backdrop(px[sx, sy]):
                continue
            comp, stack = [], [(sx, sy)]
            seen[sy][sx] = True
            while stack:
                x, y = stack.pop()
                comp.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and not bg[ny][nx] and backdrop(px[nx, ny]):
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if len(comp) > POCKET:
                for x, y in comp:
                    bg[y][x] = True
    if ground is None:   # lowest row whose dark run is wide enough to be tyres, not the floor shadow
        rows = [y for y in range(h) if sum(1 for x in range(w) if not bg[y][x] and sum(px[x, y]) < 200) > 20]
        ground = max(r for r in rows if r < h - 45)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    o = out.load()
    for y in range(min(h, ground + 1)):
        for x in range(w):
            if not bg[y][x]:
                o[x, y] = (0, 0, 0, 255)
    out.save(os.path.join(HERE, name + "_matte.png"))
    box = out.getbbox()
    print(name, "box", box, "ground_row", ground)


for view, ground in VIEWS.items():
    matte(view, ground)
