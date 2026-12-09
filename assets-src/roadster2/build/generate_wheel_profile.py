"""Photo-based six-spoke rim shape. Generate one shared, mirrored asset for Blender and Three.js.

Dimensions are game-model coordinates, not measured Roadster specifications.
Run: python assets-src/roadster2/build/generate_wheel_profile.py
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
        (.058, .060, -.30, .00, .34, .125, .138, .124),
        (.146, .149, -.36, -.105, .19, .135, .154, .135),
        (.244, .248, -.36, -.146, .10, .147, .174, .147),
        (.325, .318, -.37, -.155, .06, .175, .191, .175),
    ]
    for spoke in range(6):
        a = .10 + spoke * math.tau / 6
        for facet in range(2):
            index = len(vertices)
            for border_r, ridge_r, left, ridge, right, near, peak, far in rows:
                cross = [(near, border_r, a+left), (peak, ridge_r, a+ridge), (far, border_r, a+right)]
                vertices.extend(polar(*p) for p in cross[facet:facet+2])
                colors.extend(('#212930', '#334049') if facet == 0 else ('#4d5c68', '#292f36'))
            for band in range(len(rows)-1):
                a0 = index + 2*band
                faces.extend(([a0, a0+2, a0+3], [a0,a0+3,a0+1]))
    return [vertices,faces,colors]


data = {
    "tire": surface([
        (.338,.135,"#11151b"),(.423,.135,"#131820"),(.44,.109,"#171c23"),
        (.44,-.109,"#171c23"),(.423,-.135,"#131820"),(.338,-.135,"#11151b"),
    ], 24),
    # Recess increases continuously toward the centre. The outer alloy lip folds over.
    "inset": surface([
        (.053,.109,"#344149"),(.201,.119,"#9baab1"),
        (.312,.154,"#aab8bf"),(.324,.172,"#c6d0d5"),(.336,.149,"#52636e"),
    ], 20),
    "blades": blades(),
    "hub": surface([
        (.001,.123,"#232d34"),(.042,.124,"#35444e"),
        (.054,.129,"#6a7a82"),(.062,.111,"#172329"),
    ], 12),
}
path = Path(__file__).resolve().parent.parent / "wheel-photo-profile.json"
path.write_text(json.dumps(data,separators=(",",":"))+"\n")
