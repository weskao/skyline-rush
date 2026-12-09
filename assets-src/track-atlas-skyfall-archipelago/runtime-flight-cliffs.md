# Skyfall Archipelago flight cliffs

`skyfall-runtime-flight-cliffs.blend` contains the six exact rock meshes
under the paved takeoffs and landings of the three optional flight routes.
They are grouped by route, preserve their race placement and store the
runtime vertex colors. These are scenery only. They neither replace the
paved pads nor create a physics surface in the gaps.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/build-runtime-flight-cliffs.py
```
