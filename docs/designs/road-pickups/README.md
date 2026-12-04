# Road Supplies — authored 3D pickups, shared by the race and the guide

The four pickups (`cell`, `can`, `tank`, `overcharge`) are always the enhanced 3D version. There is
no build flag: `make 3d=1` only keeps its Roadster/Coast preview redirect (`DEV_3D`).

## One renderer, two places

| Piece | File | Used by |
| --- | --- | --- |
| Models (Blender → GLB, baked PBR) | `assets-src/pickup-<tier>/`, `public/models/pickup-<tier>/`, manifest entries in `src/model-manifest.ts` | both |
| Model loading, one fetch per page | `src/pickup-models.ts` | both |
| Instanced models + halo + glow pulse + hover/spin | `src/pickup-markers.js`, `src/pickup-aura.js`, `src/pickup-art.js` | both |
| Race placement and collection triggers | `src/effects.js` | race |
| Card previews, one WebGL context for all cards | `src/pickup-preview-stage.ts`, `src/Pickup3DPreview.vue` | guide |
| Collection effects | `src/pickup-collect-vfx.js` | race |

The guide and the race call the same `createPickupMarkers()` and the same `place()` per pickup, so
model, material, reflection map, scale, hover, spin, glow pulse and halo cannot drift apart. What
still differs is the light around them: the guide uses a fixed three-light studio rig, a track uses
its own sun and sky.

| Tier | Model | Triangles | GLB | Scene scale | Reward |
| --- | --- | ---: | ---: | --- | --- |
| cell | Armoured energy cell, glowing blue core | 1,626 | 296 KB | 1.23 | +0.25 NITRO |
| can | Orange pressure canister | 1,870 | 283 KB | 1.41 | +0.5 NITRO |
| tank | Twin gold high-capacity tank | 1,822 | 287 KB | 1.51 | +1.0 NITRO |
| overcharge | Four-hue prism core, gold caps, two gyro rings | 2,508 | 283 KB | 1.74 | Top up 3 NITRO |

Each GLB has a 300 KB budget (`src/model-manifest.ts`); the cell is 3.9 KB under it, so a rebuild that
grows its textures fails `check-glb` rather than shipping.

Collision volumes, rewards, placement, respawn timers and balance are unchanged.

The race applies additional projection-aware visibility to every quality (Low, Medium, High, Ultra).
The guide and collection transfer retain the enlarged base size. The race uses logical CSS viewport
height and camera projection, never DPR or render quality. Partial perspective compensation starts
at a smooth knee (at least 30 m), capped at 1.9× for the model and the halo alike
(`pickupVisibilityCaps`). Short viewports raise the cap by `720 / CSS height`, at most 1.45×
(2.75× at 393 px): a phone in landscape loses most of its height to the HUD. On a 393 px
landscape phone a cell at 150 m went from about 8 to 12 CSS px.
The halo is 1.7× the model (`PICKUP_HALO_SCALE`) and never compensates more than the model.
It was 2.6× with its own 2.8× cap (4.06× on a short landscape phone): about 10× the model at
150 m. That additive glow washed over the rival behind the pickup. Shrinking it left the peak
brightness unchanged and did not move the 24 px model detection distance.
In portrait only, tank and overcharge ease to 85% between about 15 and 50 m so they do not cover
the car, and are back at full size by collection depth (`pickupNearScale`). The halo brightens up
to 1.6× under a dark fog colour (`pickupHaloLevel`, read from `scene.fog.color` once per frame),
where the body blends into the asphalt; the guide keeps its studio level.
At fixed projection, the projected size increases monotonically as depth decreases; a distance-based
fade of an already amplified scale is not safe. Targets are
24 CSS px (28 on short landscape viewports), not a guarantee beyond the cap. Ground pickups lift
visually with scale to avoid clipping; no pickup position or collision volume is changed.
The existing distant LOD and bounded instanced pools remain in use, including with VFX disabled.
Match the simplified geometry's bounds to the active detailed geometry at creation and GLB swap;
never resize the displayed item merely because it crossed the 150 m LOD boundary.
No new light, mesh pool, post-process, or third-party dependency is needed. Physical-device and
full CI visual verification are required before merge.

## Loading and fallbacks

- `src/pickup-art.js` builds procedural stand-in models at scene construction. They are drawn until
  the four GLBs are parsed, and for good if any of them fails to load (all four or none, so one
  track never mixes two art styles).
- The swap to the loaded models happens only while no race is running, and `effects.update()`
  returns `true` on that frame so `world.js` warms the new shaders. Nothing compiles mid-race.
- Guide cards: the live model is always mounted. The animated WebP (its poster under reduced
  motion) is shown only until the first live frame, and stays where WebGL is unavailable; the SVG
  replaces a WebP that fails to load.

## Rendering and performance

- One `InstancedMesh` per tier (128 instances) and one instanced halo pool: at most five draw calls
  for every pickup in view. Geometry and textures are shared by the race and the guide; each
  renderer owns only its material clones (a reflection map belongs to one renderer).
- The halo is a camera-facing additive quad per pickup, tinted with the tier accent and breathing
  with the model's emissive pulse (`pickupPulse`).
- Reduced motion freezes spin, hover, glow and halo.
- Measured on Coast (desktop Chromium, 2026-11-12, scene total 543 draw calls): 30 pickups in view add
  4 draw calls and 60,000 triangles, the halo 1 draw call, a playing Overcharge effect 16 draw calls and
  4,500 triangles. With 40 pickups plus that effect shown or hidden the frame time is the same within
  noise (p50 16.7 ms both; p95 18.4 ms shown, 18.9 ms hidden). Phones are not measured yet.
- The guide draws only the cards on screen, at a pixel ratio of at most 2, and releases its WebGL
  context when the last card unmounts.

## Collection effects

A player take keeps the authored 3D model in the existing instance pool for a short transfer.
The model spins and shrinks toward the displayed car. The contact pulse stays on the item's road
frame. The neutral vehicle profile fits the body streaks, gold hoops and rear jets when the
model or LOD changes. Rivals keep a smaller cue at the item.

| Tier | Transfer | Effect duration | Car feedback |
| --- | ---: | ---: | --- |
| `cell` | 0.145 s | 0.60 s | Blue electrical ribbons sweep from the nose toward the tail |
| `can` | 0.170 s | 0.80 s | Twin orange exhaust jets and embers flare behind the fitted tail |
| `tank` | 0.205 s | 0.95 s | Two gold ovals rise in sequence, parallel to the road surface and aligned with the projected vehicle heading |
| `overcharge` | 0.230 s | 1.08 s | Three iridescent hoops spin on their original axes and expand in sequence with an outward shard burst |

The latest pickup drives the body sweep while older effects fade. Three tank slots cover a
triple pickup, and the other tiers keep two slots each. A fast sequence reuses these bounded
pools. Both gold hoops retain their feathered halo in each standard graphics tier. A brief soft light
under the chassis accompanies them. High quality adds halos to the prism hoops. Medium limits
streaks and particles. Low uses simpler cues for the other tiers. Reduced motion uses one still
ring and a faint glow.

The take generation is identified by the pickup's `downUntil`. Each take plays once, and the
same item can play again after respawning.

## Building a model

Each tier is one mesh (`pickup_<tier>`) with one material (`pickup_<tier>_pbr`) and a baked texture
set. `scripts/assets/pickup_kit.py` holds the shared helpers; `assets-src/pickup-<tier>/build.py`
is the reproducible build. Chain, from the repo root:

```sh
$BLENDER_BIN --background --factory-startup --python assets-src/pickup-<tier>/build.py
node scripts/assets/export-glb.mjs pickup-<tier>
node scripts/assets/optimize-glb.mjs pickup-<tier>
node scripts/assets/check-glb.mjs pickup-<tier> --promote
```

The AI sprite sheets in `docs/designs/road-pickups/ai-sprite-sources/` are the art reference.

## Guide sprites (fallback artwork)

Relative to `public/feature-assets/road-pickups/`:

| Tier | Animated art | Reduced-motion poster |
| --- | --- | --- |
| cell | `animated/cell.webp` | `animated/cell-poster.webp` |
| can | `animated/can.webp` | `animated/can-poster.webp` |
| tank | `animated/tank.webp` | `animated/tank-poster.webp` |
| overcharge | `animated/overcharge.webp` | `animated/overcharge-poster.webp` |

Each animation is a looping WebP of 16 frames at 85 ms (192 × 192 per frame), converted from a
1254 × 1254 4 × 4 sheet; each poster is a single frame with alpha. The sheets are archived for
editing only and are never loaded by the game.

## Verification

```sh
node --test tests/pickup-markers.test.js tests/pickup-collect-vfx.test.js tests/pickup-3d-flag.test.js \
  tests/pickup-3d-presentation.test.js tests/pickup-sprite-guide.test.js tests/effects.test.js tests/module-size.test.js
npm run typecheck && npm test && npm run build
npx playwright test tests/pickup-3d-browser.spec.js tests/pickup-3d-collection-browser.spec.js
make verify
```

CI runs the two browser specs in the browser shards (main and develop) and uploads their real WebGL
frames as `pickup-3d-visual-evidence-<shard>`. Physical-phone art review and the exact-HEAD full CI are separate
gates; see `TODO.md` for what has been run.
