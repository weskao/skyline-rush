# Cosmic Orbit curved hyperdrive channel

`cosmic-runtime-hyperdrive.blend` contains four runtime channel sections
between race km 5.060 and 5.500: the curved walls and ceiling, structural
ribs, service trays and panel lamps. Section seams use the same sampled
road frame. Color data is baked into the vertices; Blender's preview
does not reproduce the emissive runtime shader. The file is not downloaded
or used as a collider during a race.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-cosmic/build-runtime-hyperdrive.py
```

The two outer conduits continue 18 m onto each open deck, supported by low feet outside the roadway. These parts are in the existing end chunks and share the original opaque material.
