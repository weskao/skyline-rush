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


The original curved shell also carries `AtlasPanelUV` for continuous staggered
metal seams. Gaps between streamed meshes share the same station coordinates.
The native Blender material previews the seams using this layer; the game adds
screen-space anti-aliasing and dim rivet marks on Medium and High. Low retains the
original plain panels, and the rail conduits, gantry slabs, lights, and road
clearance are unchanged.

Finite Medium and High place amber consoles along the sloping lower walls and
two thin lavender lens quads on each existing rib. The original curved shell,
ceiling lamps, and driving/flight envelope are unchanged. The consoles share
the opaque shell, with no additional material, actual light, transparency, or
texture; Low and Endless retain their earlier consoles and ribs. The native
source previews the geometry and baked colors; emissive shading remains
runtime-only.
