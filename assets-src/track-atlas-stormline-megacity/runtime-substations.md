# Stormline Megacity substations

`stormline-runtime-substations.blend` contains the actual transformer yards
used by the final interchange and finish. The parts share one editable unit
mesh and retain their individual race transforms and colors. Each yard
separates the primary parts from optional detail so low-tier composition is
easy to review. The optional detail includes the sagged wires between the
upper rails and between the transformer bushings, plus copper terminals and the amber frame ends. The porcelain collars remain visible in the primary layer. The six yards share 1,026 placements of one box. The file does not change the game or add a runtime download.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build-runtime-substations.py
```
