# Cosmic Orbit docking approach

`cosmic-docking-frames.blend` contains two route-placed instances of the same
editable opaque frame. Both share the runtime's 360-vertex mesh, baked panel
colors, and road-relative transforms. The file is an authoring export; the
game builds the reusable geometry directly and does not load another asset.

With the repository dependencies, Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-docking-frames.py
```

The frames never add physics. The cross-member clears the visual flight
envelope; the legs and their wider footings stay beyond the roadway.
