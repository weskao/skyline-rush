# Cosmic Orbit docking bays

`cosmic-docking-frames.blend` contains the two playable-route bay placements at
9,630 m and 10,250 m. Both use the same editable, opaque 536-vertex hull with
baked panel colors. The 48 m interior has four warm overhead fixtures and
two-tone bands along the inner walls. A stepped starboard podium, mid deck,
roof shoulder, and equipment crown give the approach a station silhouette. The
entrance lenses share the opaque batch; the center and runway rails stay clear.
It is a visual shell, not a new collider.

Finite races use the enclosed mesh at Medium and High. Low and Endless retain
the original shallow runtime frames. The game generates the two shared geometry
variants directly; this Blender export is for authoring and does not require
an extra runtime download.

With the repository dependencies, Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-docking-frames.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-cosmic-layout.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/verify-cosmic-layout.py
```

The verifier compares the hull faces, per-vertex colors and both world
transforms in the portable layout with the current game geometry.
