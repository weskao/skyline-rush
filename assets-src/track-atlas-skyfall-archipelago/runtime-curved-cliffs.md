# Skyfall Archipelago: curved cliff strata

`skyfall-runtime-curved-cliffs.blend` contains four independently editable rock
strips outside the approach and descent. They are also included in
`skyfall-archipelago-route-layout.blend` under **Curved cliff strata**. The
vertex colors mark shale, exposed strata, and moss without a texture atlas.
The game adds its existing procedural rock detail; Blender shows the base paint.

- Approach: 274–407 m. The section starts beyond the first waterfall so it
  does not hide the existing curtain from the approach.
- Approach bank: 1,379–1,544 m. A lower connected face fills the spaces between
  the left crags without moving them or closing the sky on the right.
- Descent: 882–1,505 m local (15.294–15.917 km along the mainline), stored as two
  stream chunks (840–1,260 and 1,260–1,680 m) that share the seam ring. The
  section follows the road frame at an independent scenery offset; the original
  1,295–1,505 m face is unchanged.
- The existing road, rail, solid obstacles and flying branches remain
  separate. Low quality does not allocate these strips.

Rebuild from the repository root with
`blender -b --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/runtime-curved-cliffs.py`.
Then run `build-route-layout.py` in the same folder. Use
`python3 assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago`
to compare transformed vertices, indices and vertex colors in the full layout
against the exact mesh computed at runtime.
