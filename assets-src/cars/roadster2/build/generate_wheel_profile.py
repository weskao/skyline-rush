"""Photo-based six-spoke rim shape. Generate one shared, mirrored asset for Blender and Three.js.

Dimensions are game-model coordinates, not measured Roadster specifications.
Run: python assets-src/cars/roadster2/build/generate_wheel_profile.py
"""
import json
import math
from pathlib import Path


def polar(x, r, a):
    return [round(v, 5) for v in (x, r * math.cos(a), r * math.sin(a))]


def surface(profile, segments):
    vertices, faces, colors = [], [], []
    for r, x, color in profile:
        vertices.extend(polar(x, r, math.tau * j / segments) for j in range(segments))
        colors.extend([color] * segments)
    for row in range(len(profile) - 1):
        for j in range(segments):
            a, b = row * segments + j, row * segments + (j + 1) % segments
            c, d = a+segments, b+segments
            faces.extend(([a, c, d], [a, d, b]))
    return [vertices, faces, colors]


def blades():
    vertices, faces, colors = [], [], []
    # Hub -> rim. Offset progressively backwards so the blade gains a clear sweep.
    rows = [
        (.058, .060, -.30, .00, .34, .104, .117, .104),
        (.146, .149, -.34, -.08, .20, .109, .131, .111),
        (.244, .248, -.32, -.116, .12, .127, .151, .129),
        (.352, .339, -.31, -.139, .025, .166, .169, .166),
    ]
    for spoke in range(6):
        a = .10 + spoke * math.tau / 6
        for facet in range(2):
            index = len(vertices)
            for border_r, ridge_r, left, ridge, right, near, peak, far in rows:
                cross = [(near, border_r, a+left), (peak, ridge_r, a+ridge), (far, border_r, a+right)]
                vertices.extend(polar(*p) for p in cross[facet:facet+2])
                colors.extend(('#242528', '#373a3d') if facet == 0 else ('#55585b', '#202124'))
            for band in range(len(rows)-1):
                a0 = index + 2*band
                faces.extend(([a0, a0+2, a0+3], [a0,a0+3,a0+1]))
    return [vertices,faces,colors]


shoulder = [
    (.354, .116, "#131316"), (.372, .125, "#141417"),
    (.397, .134, "#161618"), (.415, .135, "#171719"),
    (.429, .128, "#171719"), (.437, .114, "#18181b"),
    (.44, .094, "#19191c"),
]

def tire_profile(outer):
    return outer + [(r, -x, color) for r, x, color in reversed(outer)]


# The face climbs into a machined lip that folds back under the tire bead.
inset = [
    (.053, .077, "#33363a"), (.117, .080, "#85888b"),
    (.201, .089, "#b6b8ba"), (.275, .109, "#bdc0c2"),
    (.309, .129, "#c2c5c7"), (.331, .150, "#c6c9cb"),
    (.346, .171, "#d9dcdf"), (.354, .168, "#a7aaad"),
    (.357, .122, "#343639"),
]
hub = [
    (.001, .096, "#27292d"), (.042, .096, "#323437"),
    (.054, .103, "#66696c"), (.064, .079, "#202124"),
]

data = {
    "tire": surface(tire_profile(shoulder), 32),
    "inset": surface(inset, 32),
    "blades": blades(),
    "hub": surface(hub, 16),
    # The procedural fallback uses the same profile stations within its existing triangle budget.
    "fallback": {
        "tire": surface(tire_profile([shoulder[i] for i in (0, 3, 4, 5, 6)]), 16),
        "inset": surface([inset[i] for i in (0, 2, 4, 6, 8)], 16),
        "hub": surface(hub, 8),
    },
}
path = Path(__file__).resolve().parent.parent / "wheel-photo-profile.json"
path.write_text(json.dumps(data,separators=(",",":"))+"\n")
