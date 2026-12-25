# Copy-paste prompt: Skyline Rush vehicle fidelity and verification

You are continuing the two-car work in **weskao/skyline-rush**, branch
**`feature/roadster2-reference-fidelity`**. Start from the current remote head;
do not redo completed work. Do not change `main`, `develop`, or the track-atlas
branch. No PR, force-push, or deploy. Use red/green regression tests before code
changes; run local tests and typechecks before a normal authorized push. Watch
hosted CI without blocking unrelated work. Use own judgment on polish; mark any
unverified exactness rather than claiming a 100% replica.

## References and work already implemented

- **Tianhang R2 / 天航 R2**: game ID `roadster`, asset ID `roadster2`. The
  reference is the white Tesla Roadster prototype shown in Tesla's
  [presentation](https://www.youtube.com/watch?v=qt5p-_tE8d0&t=767s), the
  [official exterior](https://www.tesla.com/roadster), and the designer's
  [door demonstration](https://www.youtube.com/watch?v=JdkIOhFmbKI&t=646s).
  Start with these tracked reference images:
  `docs/designs/roadster2-reference/photo-matched-exterior/01-rear-four-ports-and-wheel.webp`
  and
  `docs/designs/roadster2-reference/photo-matched-exterior/02-nose-side-and-canopy.webp`.
  Both have editable SVGs alongside them. `docs/designs/roadster2-reference/photo-matched-exterior/03-native-lower-nozzle-closeup.jpg` shows the actual revised Blender geometry straight-on and at an oblique angle. Use `04-refined-lower-nozzle-contours.jpg` alongside it for the newest held-camera before/after study: fuller lower graphite shoulder, the same open mouth sitting higher within the silhouette, and unchanged emission coordinates. The same folder's `README.md`
  distinguishes observed exterior details from game interpretations.
- **Vantaire GT / 夜鋒 GT**: game/asset ID `crimson-gt`, a fictional GT, not a
  second Tesla. Use `assets-src/cars/crimson-gt/ref/side.png`,
  `front_three_quarter.png`, `rear_three_quarter.png`, and `rear.png` in
  that directory. The original concept board is
  `docs/designs/3d-pipeline/track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg`.
- **Editable Blender**: `assets-src/cars/roadster2/roadster2-door-review.blend` and
  `assets-src/cars/crimson-gt/crimson-gt-door-review.blend` (closed at frame 1,
  open at 39, closed again at 76). R2's native exterior target is
  `assets-src/cars/roadster2/roadster2-photo-review.blend`. The runtime meshes
  are `public/models/cars/roadster2/roadster2{,-low}.glb` and
  `public/models/cars/crimson-gt/crimson-gt{,-low}.glb`. Keep original baked masters
  untouched if only revising an editable review. Read
  `two-car-door-handoff.md` in this folder for rebuild commands and model-space
  values. The coordinates are game art, never production specifications.
- **R2 exterior**: preserve the low wedge, roof-side color frame and smoke
  glass, slim white headlight marks and narrow red rear light, no license plate,
  dark cutaway sill, and six swept graphite spokes over a dished silver wheel
  with a sunken center. Geometry/material owners: `src/roadster-fidelity.js`,
  `src/roadster-reference-fascias.js`, `src/roadster-roof-frame.ts`,
  `assets-src/cars/roadster2/body-finish.json`, and
  `assets-src/cars/roadster2/wheel-photo-profile.json`. GT exterior side lines and
  fixed rear intake: `src/crimson-gt-side-details.ts`; retain the GT's own
  red/black silhouette and tan cabin.
- **Doors**: `src/roadster-door-aperture.ts`, `src/roadster-doors.ts`,
  `src/roadster-side-details.ts`, `src/roadster-upper-shutline.ts`,
  `src/garage-stage.ts`. Each car's `door-fit.json` is under its asset
  directory. For R2 the closed visible shutline must come from the same cut
  as the open leaf. The lower body, side glass and outer roof-glass strip move
  together; fixed windshield, center roof spine and rear glass stay on the
  chassis. Body inner edge `|X|=0.58`, outer roof's inner cut `|X|=0.44`,
  sill `Y=0.36`. GT swings outward from its front hinge without lifting.
  Test both sides, at closed, mid-travel and open, for panel/cabin collisions,
  a detached strip or holes in the painted roof frame, and restoring the exact
  source mesh after closing. Animation uses elapsed presentation time, not the
  camera's frame cap.
- **Rear lower nozzles and VFX**: four individual short graphite nozzles with
  visible raised shoulders and small hollow lips, not dark bay cavities and not
  fans or center rotors. Upper four bronze rings remain separate. Source
  `assets-src/cars/roadster2/lower-outlet-photo-profile.json` is the shared visual
  coordinate source for the procedural mesh, Blender builder
  `assets-src/cars/roadster2/build/roadster_parts.py`, and
  `src/roadster-lower-jet-vfx.ts`. Follow `src/aero-vfx.js`,
  `src/garage-preview-tier.ts` and `src/garage-stage.ts` for activation.
  The new lower visual layer plays only on active Boost/NITRO, or after explicit
  selection of the corresponding Inspect preview, at Medium and above with
  effects/motion allowed. It ramps in, sustains and releases from the four
  lips together. Zero lower-jet draws when idle or suppressed, one instanced
  draw when lit. Preserve existing upper effects and GT behavior; no real
  thrust or flight-control changes, no exhaust covers/extensions asserted from
  insufficient source evidence.
- **UI and same-quality parity**: Garage Home and Inspect both expose the
  same `src/GarageDoorToggle.vue` button. All cars share exactly two icons
  in `src/assets/garage/doors/` (closed/open), no per-car artwork; retain
  44px targets, keyboard focus, accessible switch state, and flight-disabled
  behavior. Use `src/GaragePanel.vue`, `src/garage-ui.ts`,
  `src/garage-door-control.ts`, `src/player-car-appearance.ts`,
  `src/garage-model.ts`, and `src/world-frame-readiness.ts`. Low uses the
  Low GLB; Medium/High/Ultra use the authored High GLB. The same equipped
  model/trim must appear in Home, Garage, Inspect and driving, including
  the first real countdown/race/free-drive frame. Lighting and camera may
  vary; geometry and paint identity must not. Do not swap a different shell
  into a moving race or introduce a duplicate GLB download.

## Verify before suggesting any further changes

1. Run the lint/typecheck and targeted tests for both vehicles:
   `pnpm typecheck`;
   `node --test tests/{roadster-doors,roadster-roof-frame,crimson-gt-doors,roadster-rear-outlets,roadster-lower-jet-vfx,car-appearance-parity,garage-door-control,garage-studio-stage,car-model-draws,module-size}.test.js`.
   Run the full suite from a complete checkout, not a selectively materialized
   workspace. Validate both R2 GLBs with `scripts/assets/check-glb.mjs` /
   the repository's normal asset gate; update the manifest if exports change.
2. Capture a matched side and top closed/open pair for both cars; at minimum
   capture parked rear straight-on, rear three-quarter, sustained Boost,
   NITRO, and full decay for R2. Use the same framing/exposure to make the
   small physical nozzle lips legible. Check Low using the same model across
   all four surfaces and verify VFX Off / reduced motion. Use at least one
   ordinary countdown race and a direct Free Drive start.
3. Keep draw-call budgets, shared materials, and geometry caching; dispose
   temporary resources and do not add per-jet listeners or allocation loops.
   Verify mobile 390px controls as well as a desktop view. Don't touch race
   collision, handling or unrelated visuals. Render actual browser/Blender
   screenshots or an MP4, then report what you changed, the commit on this
   branch, any exact remaining CI action, and what still needs human review.
