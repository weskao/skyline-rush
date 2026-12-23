# Volcanic Crown steam gallery

`volcanic-crown-runtime-gallery.blend` contains four adjacent runtime
chunks of the representative steam gallery (approximately race km
3.869–4.789). Both shoulders are included; the stone ribs, eaves, iron
ducts and vent fittings are separated by swatch into editable meshes.
Triangles retain their runtime position and winding. The hidden guide
collections contain eight steam-carrier quads with runtime UVs.
The outer left shoulder also includes the staggered basalt lip inserts.
The formerly open cold bank is backed by tessellated strata cut into the
existing opaque shoulder. The wall replaces the original exterior shelf,
using its triangle budget rather than introducing a render pass; it ramps
down before the final bay. Twelve editable cold-bank meshes preserve their
rock swatches, while the road, ducts and steam-carrier UVs are unchanged.
The right shoulder rotates the existing cap in two out of three bays to form
sloping eaves without adding triangles or closing the opening toward lava.
The insert tips stop outside the playable and flying-lane columns.
Stepped basalt slabs close the gallery from km 3.869 to 4.669, at least
31 m above the road and so clear of the 12 m flight maximum. They run down
behind the cold bank, rest on raised rib pillars on the right and leave the
side to the lava open. They belong to the right shoulder's own draw.
Each bay uses one continuous duct and an open sleeve around it, preserving
the original shoulder triangle count with the added stone lips. In the final
partial chunk the lip stops before the exit and the outside ribs and shelf
taper down, leaving both outlet heads and the open flight column.
In one central bay the lava-side curb has three editable basalt swatches.
It spans 1,224–1,284 m on ground edge 2 (race km 4.133–4.193) and its
ends drop into the existing shoulder. This is the same non-indexed right
shoulder batch in the game: 90 opaque triangles at Medium and High, no
new render pass, material or texture, and no change to road or collision.
Low keeps the original submitted triangle range.

The in-game steam is animated by Three.js, not by this Blender file.

To regenerate from the repository root with dependencies installed,
Node 22.18 or newer, and Blender 4.3 or newer:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-runtime-gallery.py
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build-route-layout.py
blender -b assets-src/track-atlas-volcanic-crown/volcanic-crown-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/verify-runtime-gallery.py
```

This is an authoring snapshot. The race still generates the same geometry;
it does not download this file or add a render pass.
