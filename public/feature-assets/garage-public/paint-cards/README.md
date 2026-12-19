# Garage paint artwork (@3x)

Nine 960×510 WebP car-body thumbnails are stored here at **3× design density**, so the nominal layout size is 320×170 CSS pixels, further responsive to the collection grid. The game renders assets at **1× UI size**, never upsizes raster imagery at runtime.

Original artwork:
- pearl@3x.webp, aurora@3x.webp, glacier@3x.webp
- coral@3x.webp, cobalt@3x.webp, obsidian@3x.webp

Shared Deep Crimson finish:
- `crimson@3x.webp` uses the same front-quarter crop and blue studio light as the paint collection. The
  `coral@3x.webp` artwork was the image reference for a deep crimson (`#9a1424`) variant. The generator output
  was downsampled to the 960×510 runtime card size.
- The car picker uses separate 432×198 transparent WebPs in `../car-picker/`. The Crimson GT thumbnail
  reframes the car geometry used for the previous factory artwork (`assets-src/cars/crimson-gt/build.py` and its
  Blender master). The Roadster thumbnail uses the actual procedural car from `src/car-model.js`. Both are
  rendered under the same studio light rig, with the full wheels and wing visible, at up to 144×66 CSS pixels.

Shared Solar Sprint (曜黑競速黃) finish:
- `eclipse-yellow@3x.webp` keeps the original paint ID for saved finishes. The
  image uses the Coral card as its editing base and the supplied Solar Vortex GT
  reference for the yellow centre stripe, pinstripes and black finish.
- In 3D the Solar uses its factory atlas. The other models project the pattern
  in the car's closed pose so opening a door carries the graphics with it.
  Keep the full-car Blender render in the picker.

Shared Matte Gray (消光灰) finish and the Riftfin T2 picker:
- `matte-gray@3x.webp` and `../car-picker/riftfin-t2@3x.webp` are Cycles renders of the Riftfin T2's game master
  (`assets-src/cars/riftfin-t2/riftfin-t2.blend`, built from the Tripo mesh; Tripo paid plan, commercial use, no
  attribution): the smoothed body in the Matte Gray paint, smoked glass, satin rims and rubber tyres.
  `assets-src/cars/riftfin-t2/card/render_cards.py` reuses the Crimson GT's card light and picker HDRI; its docstring
  has the render and encode commands. The card is a front three-quarter crop rather than a close-up, and mirrors the
  car, to keep the scan's softer left vent edges out of view.

Names and status labels remain live Vue DOM, not baked into artwork. The image URL respects Vite's BASE_URL for GitHub Pages.

The Medium/High card glint is a compositor-friendly CSS sweep, while actual Garage Three.js body paint uses a MeshPhysicalMaterial clearcoat and animated fragment shader sweep. Low, VFX-off, comfortable mode, and Reduced Motion keep the artwork static and disable the sheen. No extra canvas or per-frame GPU material allocation.

Unlock/ownership logic and free-trial release policy are unchanged.

## Planned shared violet finish (preview only; not yet shipped)

- [ ] Confirm the unimplemented purple car reference and factory paint color. The Keel R-01 reference in this branch is mist cyan, not purple. Provisional direction: metallic violet, candidate swatch `#7138b5`; the final color must match the approved purple-car reference.
- [ ] Create a native 960×510 `violet@3x.webp` by editing the shared Coral paint-card reference, changing only the body paint color/finish; retain the crop, headlights, background, glass, wheels and trim. Compare at 1× with all existing cards.
- [ ] Add the stable shared `violet` preset to `PAINTS` in `src/appearance.ts`, English and Traditional Chinese labels, and a documented unlock threshold. Do not register a new vehicle or change existing paint entitlements.
- [ ] Confirm the same artwork and actual material preview/equip on Roadster, Crimson GT, Riftfin T2 and future models in Garage and inspection/Studio mode. Verify car switching, locked/Pages builds, desktop/tablet/phone orientations, screenshots and exact-HEAD CI. Do not enable the preset before the image and tests are ready.

See the shared paint artwork rules in [CLAUDE.md](../../../../CLAUDE.md).
