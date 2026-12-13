# Cosmic Orbit station outer shell

`cosmic-orbital-shell.blend` places the 139 high-quality race modules along
three exterior station stretches. Their 192-vertex panel mesh, baked color,
and route transforms come from the Three.js runtime. All objects share the
same editable Blender mesh. The left-side installation leaves the driving
area, flight corridor, and gaps in the planet view clear. The middle stretch
begins at 1.140 km in finite Medium and High, bringing the station into the
1.213 km debris-weave camera. Low and Endless retain the former 1.380 km
start. Between 1.140 and 1.425 km, five groups of panels have stepped roofs
(89–117% of the standard panel height), preserving the shared mesh, road
offset, and former framing in Low and Endless.
Unloading a streamed panel batch releases its instance buffer, not
the shared mesh or material.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-orbital-shell.py
```

This is an authoring export only; the race does not download an extra asset.
