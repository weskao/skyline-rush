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
    # Narrow machined outside edges surround each broad graphite face.
    rows = [
        (.058, -.47, .19, .084),
        (.146, -.46, .10, .096),
        (.244, -.35, .11, .120),
        (.352, -.13, .22, .166),
    ]
    facets = [
        (1, 2, "#151619", "#222326"),
        (0, 1, "#969a9f", "#292b2f"),
        (2, 3, "#18191c", "#969a9f"),
    ]
    for spoke in range(6):
        a = .10 + spoke * math.tau / 6
        for left_index, right_index, left_color, right_color in facets:
            index = len(vertices)
            for r, left, right, depth in rows:
                inner = r - .010
                cross = [
                    (depth, r, a + left),
                    (depth + .005, inner, a + left + .038),
                    (depth + .005, inner, a + right - .038),
                    (depth, r, a + right),
                ]
                vertices.extend(polar(*cross[i]) for i in (left_index, right_index))
                colors.extend((left_color, right_color))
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
    (.053, .063, "#303236"), (.117, .069, "#73777c"),
    (.201, .082, "#aeb3b8"), (.275, .104, "#c2c7cc"),
    (.309, .123, "#c8ccd0"), (.331, .148, "#d0d4d8"),
    (.346, .171, "#d9dcdf"), (.354, .168, "#a7aaad"),
    (.357, .122, "#343639"),
]
hub = [
    (.001, .085, "#1a1b1e"), (.042, .085, "#202125"),
    (.054, .092, "#53575c"), (.064, .068, "#18191b"),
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
