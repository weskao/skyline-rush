---
paths:
  - "src/garage-*.ts"
  - "src/garage-*.js"
  - "src/Garage*.vue"
  - "src/appearance.ts"
  - "src/car-catalog.ts"
  - "src/car-model.js"
  - "tests/garage-*"
  - "tests/crimson-gt-browser.spec.js"
---

# Garage equipment works on every car

Every new or updated Garage item, including paints, cosmetics, and vehicle-mounted VFX,
must preview and equip correctly on every selectable car. Use the shared equipment catalog
and application path. Fit model-dependent effects to the active car's geometry or attachment
points so the same equipment also works when a new car is added.
For new paint IDs, names and artwork, follow `.claude/rules/raster-artwork.md`.

Changing car models carries forward the equipped paint and any live paint preview. Persist
only the equipped paint for the new car, and let the shared model loader warm the replacement
before drawing it. Guards: `tests/crimson-gt-browser.spec.js` and `tests/garage-model.test.js`.
Locked effect strategies must keep the same port-update methods as the active effects.
They must accept model-authored ports without allocating or showing the locked visuals.

Verify each changed item on every selectable car. Check the Garage preview and the equipped
appearance after switching cars, including the home showcase and races where the item appears.

## Door presentation

Opt cars into door previews only when the Garage stage can display their actual open and
closed geometry. Cars with a fixed canopy show a localized, noninteractive explanation
in Garage and Inspect, not a dead opening control. This does not restrict their other
Garage equipment. Verify the behavior when switching between car models, and keep the
existing ground controls and Inspect camera usable in both phone orientations.

## Wheel rims

Keep one price/ID/asset catalog in `src/wheel-rim-catalog.ts`. Each rim is a Wave 3
Demo Coin offer, with one unlock shared across cars and a separate equipped choice
for each car. Stay inside the existing checkpoint, quoted debit and build-time
release gates. Do not add a second wallet or treat demo inventory as real ownership.

Generate each normalized, +Z-facing GLB with `node scripts/assets/generate-wheel-rims.mjs`.
One indexed primitive, one satin vertex-color material, no textures, emission or
extra shadow/pass. Keep normalized radius 1, at most 2,500 triangles and one shared
parse per rim per renderer. Keep the 3× static catalog preview derived from the GLB.
Fit each new car under its four existing spin pivots; mirror directional rims, keep
the original tires/fixed calipers/physics, and show factory on missing assets.
For Riftfin, preserve the legacy fused-mesh tire cutout. On a split wheel, replace
only the `riftfin_rim` primitive and keep `riftfin_tyre` intact. Reject an unknown or
incomplete set before changing any wheel.
Verify raw High and Low assets, actual Studio and Race frames, and clear pending
switches before GO. Never add a per-frame fetch, scene traversal, compile or geometry
allocation for existing equipment. See [the rim handoff](../../docs/designs/3d-pipeline/wheel-rims/README.md).
