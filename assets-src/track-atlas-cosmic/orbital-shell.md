# Cosmic Orbit station outer shell

`cosmic-orbital-shell.blend` places the 125 high-quality race modules along
three exterior station stretches. Their 192-vertex panel mesh, baked color,
and route transforms come from the Three.js runtime. All objects share the
same editable Blender mesh. The left-side installation leaves the driving
area, flight corridor, and gaps in the planet view clear.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-orbital-shell.py
```

This is an authoring export only; the race does not download an extra asset.
