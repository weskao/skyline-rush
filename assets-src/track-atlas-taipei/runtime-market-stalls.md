# Taipei temple-market stalls

`taipei-runtime-market-stalls.blend` contains the linked timber stall,
cloth awnings and lanterns used in the race, with all 15 placements.
Editing the mesh changes all linked parts; their transforms remain editable
individually. Runtime vertex colors are preserved. The in-game lantern
highlight comes from its existing opaque shader draw, not this file.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-market-stalls.py
```


The finite race reuses the same linked stall for two formerly tall facades
on the temple-side pavement, at about 5.014 and 5.115 km. Both retain their
original scale and offset; this keeps the sightline to the temple open.
Endless retains the original facade type. The portable layout now contains
23 shared market placements, including eight in the approach.
