---
paths:
  - "src/garage-*.ts"
  - "src/garage-*.js"
  - "src/Garage*.vue"
  - "src/appearance.ts"
  - "src/car-catalog.ts"
  - "src/car-model.js"
  - "src/world.js"
  - "tests/riftfin-t2-browser.spec.js"
  - "tests/garage-*"
  - "tests/crimson-gt-browser.spec.js"
  - "src/roadster-door*.ts"
  - "assets-src/cars/**"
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

Every renderer that draws a player car paints it with a whole `PaintPreset` through
`applyPaintFinish` (procedural body, followed by the GLB rig) or `paintCarModel` (a bare GLB, as
in the car premiere): colour, metalness, roughness and a matte paint's clearcoat-off together.
A bare colour left the Studio drift preview glossy for Matte Gray, and the premiere showed
whatever the GLB had baked. A new car or screen never relies on the GLB's baked finish.
Guard: `tests/car-paint-every-surface.test.js`.

The drift preview's WebGL context links shaders independently of the showroom. Wait for
`compileAsync` and the completion of both transparent material passes before drawing its
procedural scene or swapping in a GLB. Keep the poster or procedural scene visible during
linking. First-use diagnostics can block the click frame if either draw starts early.
Guard: `tests/garage-drift-trail-browser.spec.js`.

Verify each changed item on every selectable car. Check the Garage preview and the equipped
appearance after switching cars, including the home showcase and races where the item appears.

## Garage doors on every player car

Every selectable car must open and close both doors through the shared Garage action at every
shipped LOD. Author its opening style and hinge motion for its own body, using a sports-car door
layout. Model visible shut lines and exterior handles that follow the flank and move with the
door where appropriate. Check that the closed panels seat flush and that the full opening travel
clears the fixed shell, fenders and wheels. Keep cabin openings backed by interior geometry.

Run the catalog-wide door contract test against the packaged GLBs when adding a car. Inspect
closed and open WebGL captures on desktop and in both phone orientations.

## Continuous scene during car selection

Preserve v0.33.0 Garage behavior: while a different player GLB downloads or its
shaders compile, keep the existing road / Coming Soon preview or inspection Studio
scene rendering on the same canvas, with the same camera and track. Only replace
the car dressing; the shared procedural car remains the fallback until the new
GLB is ready. Never call the full-frame loading gate or hide the canvas solely
because a Garage car is pending. Keep the initial Home and pre-race grid loading
gates, real context-loss handling and no-compilation-after-GO invariant intact.
Regression: delay a car GLB request in both road view and Studio; assert continuing
rendered frames, identical canvas and scene, no data-frame-loading transition,
and successful replacement. See `tests/riftfin-t2-browser.spec.js`.

Car picker and Garage category changes are immediate on every viewport. Do not start a
cinematic camera move, catalog entrance fade or selection/equip flash for a car or tab.
Cancel a pending navigation move on selection; retain the selected camera pose on tab
changes. Effect tabs and effect cards only highlight: they never move the Garage or Inspect
camera (owner, 2026-12-15: keep the view consistent in both). Only explicit Inspect entry and
Inspect exit play a move. Guards: `tests/cinematic-navigation-browser.spec.js` (*effect tabs and
effect cards*), `tests/cinematic-navigation-moves.test.js`, `tests/garage-effect-focus.test.js`.
Two control-local motions are allowed (owner, 2026-12-15), both instant under reduced motion,
Comfort and VFX Off: an Effects category tab opens its label sideways when selected and folds it
when deselected (`GarageHudTab` `expandOnSelect`, default false, opt in per host), and the Effects
Info terms box scales out of its key and shrinks back on an outside press (`GarageVfxTrialDisclosure`).
Guards: `tests/garage-hud-tab-expand.test.js`,
`tests/garage-vfx-motion-browser.spec.js`.
Keep existing responsive layout and shared model loading, paint and ownership contracts.

## Door presentation

Opt cars into door previews only when the Garage stage can display their actual open and
closed geometry. Cars with a fixed canopy show a localized, noninteractive explanation
in Garage and Inspect, not a dead opening control. This does not restrict their other
Garage equipment. Verify the behavior when switching between car models, and keep the
existing ground controls and Inspect camera usable in both phone orientations.

## Wheel rims

Keep the wheel close-up toggle in the stage controls, not over the live preview.
When space is tight, collapse its visible label rather than its 44px hit area
or accessible name. Guards: `garage-stage-clearance-browser.spec.js` and
`wheel-rims-browser.spec.js`.

On a phone the catalog pane can be as short as 59 px. Every rim card, its Equip button
included, must fit whole inside it in both orientations: use the row layout in
`src/wheel-rim-showroom.css`, not a stacked card, and keep the card's middle a preview tap.
Guard: *phone rim cards* in `wheel-rims-browser.spec.js`.

Keep one price/ID/asset catalog in `src/wheel-rim-catalog.ts`. Each rim is a Wave 3
Demo Coin offer, with one unlock shared across cars and a separate equipped choice
for each car. Stay inside the existing checkpoint, quoted debit and build-time
release gates. Do not add a second wallet or treat demo inventory as real ownership.

Generate each normalized, +Z-facing GLB with `node scripts/assets/generate-wheel-rims.mjs`.
One indexed primitive, one satin vertex-color material, no textures, emission or
extra shadow/pass. Keep normalized radius 1, at most 4,000 triangles and one shared
parse per rim per renderer. Keep the 3× static catalog preview derived from the GLB.
Fit each new car under its four existing spin pivots; mirror directional rims, keep
the original tires/fixed calipers/physics, and show factory on missing assets.
For Riftfin, preserve the legacy fused-mesh tire cutout. On a split wheel, replace
only the `riftfin_rim` primitive and keep `riftfin_tyre` intact. Reject an unknown or
incomplete set before changing any wheel.
Verify raw High and Low assets, actual Studio and Race frames, and clear pending
switches before GO. Never add a per-frame fetch, scene traversal, compile or geometry
allocation for existing equipment. See [the rim handoff](../../docs/designs/3d-pipeline/wheel-rims/README.md).

## Car-switch loading colours and local playtest access

Each car has its own designed loading colours in `GARAGE_LOADING_COLORS` (`src/garage-car-shimmer.ts`): line = the car's signature colour, body = a near-black tint of it; the green is only a fallback. A new car adds its entry (`tests/garage-car-shimmer.test.js` fails without it).

A new item must also be usable in the local unlocked builds: see `unlock-separation.md` (Shared Garage and Store playtest access).
