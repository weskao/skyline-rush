# Task 7 — Concept hero car and Garage car selection

Part of [../../../superpowers/plans/3d-visual-fidelity-pipeline-plan-v2.md](../../../superpowers/plans/3d-visual-fidelity-pipeline-plan-v2.md) · Spec v2 Phase 6 · Scope tags: [README.md](README.md).

**Starts after:** Phase 2d (Roadster close-out, default-on). May run in parallel with Task 5 on its own branch.
**Look target:** the studio 2×2 panels of
[track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg](../track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg):
- front 3/4 view: light blade
- side view: low wedge, cab-forward canopy
- rear 3/4 view: swan-neck wing deployed
- rear view: full-width light bar and quad round thrusters

There are no badges or logos.

**Files (expected):**
- Car assets: `assets-src/<car-id>/` (build script and Blender master), `public/models/<car-id>/` (GLB and low LOD),
  and the manifest entry in `src/model-manifest.ts`.
- Rig: `src/garage-model-rig.ts`, reused as-is.
- Car selection:
  - a new car catalog next to `src/appearance.ts` / `src/garage-skin-catalog.ts`
  - `src/garage-ui.ts` and the Garage Vue/HTML templates for the car picker
  - the save and Cloud Save fields, i18n strings, and What's New / release notes
- Tests: unit and browser specs for each of the above.

**Produces:** a second player car that players can select, equip and race. It uses the same physics, ports and
equipment as the Roadster, and the procedural Roadster stays its load fallback.

## Owner gates (ask before starting the affected step)
- [x] The car's display name and stable ID (the working ID `concept-gt` is a placeholder).
  - **Decided 2026-11-09 (owner):** display name **Crimson GT**, stable ID **`crimson-gt`**. Replaces the `concept-gt`
    placeholder; the ID is final and must not change after release.
- [x] Vantaire GT unlock and factory finish (2026-11-19): **Vantaire GT** (夜鋒 GT, stable ID `crimson-gt`) becomes permanently
  available at **18 Career stars**. Classic Career counts each track's best 1–3 stars once. Six perfect tracks are the
  earliest possible unlock and other combinations can reach it across more tracks. No currency is spent.
  - Locked cars can be previewed in 3D. The optional, one-time **24-hour test drive** starts from the explicit Garage
    action and permits regular races. Reaching 18 stars while driving the GT keeps it equipped. The results screen
    uses the shared acquisition dialog when a Career finish crosses the threshold. The GT opens the race reward batch,
    then the results page offers the Garage after the dialog closes.
  - The trial uses the earliest saved start on Google Cloud Save and browser storage for guests. An expired trial
    allows the current race to finish and falls back to Stratosway R2 for the following race, unless the player has
    reached 18 stars. A car selection from the previously free build does not grant access. The GT finish stays saved.
  - Deep Crimson (`crimson`, `#9a1424`) is the GT's factory finish. The initial free build was approved November 12
    and reconfirmed November 14 while the star threshold was open.
- [x] The concept board's generator and terms of use, recorded in [../concept-art/README.md](../concept-art/README.md).
  This is a release gate.
  - **Closed 2026-11-14 by the owner after discussion;** the README entry itself was not written in this pass.
  - **Decided 2026-11-09 (owner): the board is AI-generated; its generator and terms of use are recorded in the
    concept-art README, and the GT may be derived from the board's design.** Derivation is allowed only once that
    record shows the terms permit commercial use and redistribution.
  - **Still open:** the owner writes the generator name and terms into the README (not recorded yet).

## New-car Garage door checklist

- [ ] Author a car-specific sports-car hinge style, visible shut lines and exterior handles.
- [ ] Register both moving door panels with the shared Garage action on every shipped LOD.
- [ ] Run the catalog-wide door guard and verify closed and open WebGL views on desktop and in
  phone portrait and landscape. Check panel fit, fender and wheel clearance, and cockpit backing.


## By project (committed once)
- [x] RED tests first (2026-11-13), part 1: `tests/crimson-gt-model.test.js`, `tests/car-catalog.test.js` and
  `tests/crimson-gt-browser.spec.js`, each RED before its implementation.
  - the manifest has the required nodes and pivots (`wheel_*`, `wing_*`, `thruster_01..04`, `lift_fan_01..04`): same
    `nodes` list as `roadster2`
  - the GLB thruster, wing and wheel pivots sit within 1e-4 m of the procedural ports, on both LODs
  - 2026-11-13 rebuild, RED on the old GLBs (`wheel_fl_axle: node exists`): each hub hangs on a static
    `<wheel>_axle` at y .357, and the rear nozzles sit one rigid offset (0, -.33, -.415) from the rear ports
  - the equipped car persists across reload (local save)
  - a save without a car loads as the Roadster with its paint
- [x] Tests, part 2 (2026-11-13):
  - collision box, road contact and camera target are identical to the Roadster's: `tests/car-catalog.test.js`
    (the simulation takes no car input) and `tests/crimson-gt-browser.spec.js` "the GT stands on the road and under
    the chase camera exactly like the Roadster" (car root, chase camera, procedural tyres equal; GLB tyres touch the
    road within 0.005). These are guards: the product already behaved this way, so there was no product RED.
  - the equipped car persists across Cloud Save: see the Cloud Save box below.
- [x] A locked preview keeps the saved car and trial untouched. The renderer requests the preview model only while
  the Garage is open. `tests/car-catalog.test.js` failed on the pre-feature renderer and passed on the feature branch.
- [x] The focused GitHub branch gate passed on `0dead842`: unit-tests, Cloud Save, and quality-gate.
  [Run 44359580440](https://github.com/weskao/skyline-rush/actions/runs/44359580440).
- [ ] Verify the GT unlock flow on a physical phone in portrait and landscape.
- [ ] Publish the Firestore rules with the website and verify test-drive restoration with a real Google account.
- [x] Blockout from the four studio panels (image-to-3D allowed only as a blockout). Then author the car in Blender
  around the shared collision envelope and ports. Do **not** move the ports to match the image.
  - 2026-11-12: `assets-src/cars/crimson-gt/` (`build.py`, `bake.py`, `crimson-gt.blend`), authored in bpy, no
    image-to-3D mesh. Ports and pivots are the Roadster's. Silhouette IoU against the panels is 0.745 to 0.833,
    below the 0.90 forms target; the measured deviations and the inferred list are in
    `assets-src/cars/crimson-gt/asset-brief.md`. Parity review and sign-off stay open under "By device".
  - 2026-11-13: rebuilt from the panel silhouettes instead of the Roadster's shape (`build/gt_body.py`,
    `build/gt_parts.py`). Wheel, wing and lift-port pivots stay on contract; the owner approved a smaller tyre
    (radius .337) and a shorter tail with the rear nozzles ahead of the contract rear ports. Silhouette IoU:
    side 0.936, front 3/4 0.865, rear 3/4 0.871, rear 0.857 (0.968 / 0.872 / 0.880 / 0.905 without the wing,
    which only one panel shows). The 0.90 target is met in the side view only.
  - 2026-11-13, iteration 8: the wing rests stowed over the tail deck (owner-approved; the contract pivot is
    unchanged and a static `wing_stow` node carries the offset), so the three panels without a wing are measured
    in the rest pose and the rear three-quarter panel with the wing raised. Rest: side 0.952, front 3/4 0.878,
    rear 3/4 0.877, rear 0.882. Wing raised: 0.936 / 0.865 / 0.871 / 0.837. **0.90 is met in the side view only**;
    the measured ceilings and their reasons per view are in `assets-src/cars/crimson-gt/asset-brief.md`. The mattes were
    not tuned.
  - 2026-11-14, owner: the three views below 0.90 (front 3/4 0.878, rear 3/4 0.877, rear 0.882) are an accepted
    deviation; the measurements stand and the GLBs are unchanged.
  - 2026-11-13, iteration 9 probes (not adopted): four variants of the inferred dimensions (stowed endplate
    height, nose, tail plan, endplate + tail) built headless in scratch copies and measured with the same gate.
    Best gain at rest on the three views below 0.90 is +.004; the nose and tail variants each regress a view. The
    owner kept iteration 8, so the GLBs, master and manifest are unchanged. Table in the asset brief.
  - 2026-11-13, master: the `.blend` in `4ca197b1` (wave3 audit branch) is an older build (22,540 triangles, no
    cabin, hood vents, stowed-wing endplates or flake textures). Owner decision: develop's iteration 8 master is
    the one to build from. The merge of that branch (`114af6ea`) left the master unchanged.
- [x] Materials: a deep-red metallic clearcoat that responds to `PAINTS`, emissive light blade and rear bar,
  dark glass, five-spoke wheels.
  - 2026-11-13: all 6 `PAINTS` tint the GLB body (`tests/crimson-gt-browser.spec.js`).
  - LOD0 22,996 triangles / 1,204,084 B, low 13,926 triangles / 541,088 B, KTX2 normal, AO and flake
    (2026-11-13, iteration 8).
  - `check-glb: PASS` on both LODs; manifest hashes match (`tests/model-manifest.test.js`).
- [x] Material gaps closed (2026-11-13): a tiling flake normal map under the clearcoat (the baked normal shapes
  the coat), see-through glass over a cabin with seats, and a hood vent pair with slats.
  `tests/crimson-gt-model.test.js` "flake layer under the clearcoat, see-through glass over a cabin, hood vent pair"
  on both LODs; RED on the previous GLBs (no `cabin`, `hood_vent_l` or `crimson_gt_flake`, opaque glass). The cabin,
  vents and flake are inferred (the panels show them only partly): listed in the asset brief.
- [x] Rig via `bindGarageRig` unchanged (`src/garage-model-rig.ts` has no diff); the wheels spin in a race. All 6
  paints and all 22 `GARAGE_SKINS` preview on the new car (`tests/crimson-gt-browser.spec.js`, 2026-11-13).
- [x] Wing and lift fans (2026-11-13): `tests/crimson-gt-browser.spec.js` "the GT wing rests stowed, tilts and
  raises with the procedural wing, and the lift fans follow the jets" (the GLB `wing` and `wing_blade` follow the
  procedural parts, the endplates stay on the blade, the fans show with the jets). All 22 skins were captured on
  the GT one by one (`CRIMSON_GT_SHOTS=<dir>`) and inspected on contact sheets: each previews on the GT.
- [x] Garage car selection UI (2026-11-13, `src/GarageCarPicker.vue`, `src/car-catalog.ts`):
  - a car picker on Garage Home and Preview Studio, showing the car in use
  - the equipped car is shown on the Home showcase and in races, with no URL flag
  - keyboard (Enter on a native button), touch on phone portrait 390x844 and landscape 844x390, and car names in
    every supported language (`tests/i18n.test.js`)
  - each car remembers its own paint and both use the same collection
  - 2026-11-13 fix: on a dev server started with `3d=1` (`?model=roadster&look=3d`; historical; gate removed) the Roadster GLB covered the
    equipped GT. The equipped car's own model now wins (`carModel() ?? forced` in `src/garage-model.ts`); the flag
    dresses only the Roadster. RED (`Expected "crimson-gt", Received "roadster2"`) → GREEN in
    `tests/crimson-gt-browser.spec.js`; rule 13 in `.claude/rules/3d-asset-pipeline.md`.
- [x] Car picker focus order (2026-11-13): `tests/crimson-gt-browser.spec.js` "keyboard: Tab walks the cars in
  catalog order, Enter equips the focused car, and the paints come after the picker".
- [x] Deep Crimson card (2026-11-13): `crimson@3x.webp` (960×510, 3× the 320×170 card) shares the
  painted collection's close-up composition and is available for all cars. The full-car render now appears in the car
  picker beside the Roadster. Browser coverage checks the art, labels and responsive bounds at 390×844,
  844×390 and 1440×900. See the [artwork notes](../../../../public/feature-assets/garage-public/paint-cards/README.md).
- [x] The car picker shows the locked preview, trial activation and expiry, and owned selection in both locales.
  The save and race start also enforce the same 18-star or active-trial requirement.
- [x] Local save for the equipped car (`skyline-rush-car`) and each car's paint (`skyline-rush-car-paints`), with a
  backward-compatible load: no entry means the Roadster, whose paint stays in `skyline-rush-paint`. No change to
  existing paint or skin entitlements.
- [x] Cloud Save field for the equipped car (2026-11-13): an optional `car` in the cloud document, validated in
  `firestore.rules` together with the client (`src/cloud-progress-merge.ts`, `src/cloud-progress.ts`). A save
  without it loads as the Roadster; a device that already picked a car keeps its own pick. RED → GREEN
  `tests/cloud-progress.test.js`, `tests/car-catalog.test.js`, `tests/firestore-rules.test.js`; emulator browser
  test in `tests/cloud-emulator-browser.spec.js` (`npm run test:cloud`: 16 passed, rules 3/3). Each car's paint
  stays a local save.
- [x] The Low tier requests only `crimson-gt-low.glb`; rival cars stay procedural (one GLB root in a race); a
  missing GLB falls back to the procedural car with no page error. The car never swaps during a race.
- [x] Preload and compile the equipped car before GO (2026-11-13): `tests/shader-warmup-browser.spec.js` runs with
  the GT equipped (boost, afterimages, top speed), with and without `?look=3d` (historical; gate removed): 2/2, no program compiles mid-race.
  The starting grid waits for the GLB (`556d163c`, 2026-11-21), then the GT races dressed and compiles nothing while
  driving; a GLB landing after GO is not attached mid-race (`tests/crimson-gt-browser.spec.js`, `tests/garage-model.test.js`).
- [x] `npm test`, `npm run typecheck`, `npm run build` and `node --test tests/module-size.test.js` (2026-11-13).
- [x] Regression with the new car (2026-11-13): `HERO_CAR=crimson-gt` equips the GT in the Phase 2b track matrix
  (`tests/hero-roadster-tracks-browser.spec.js`, which now asserts the dressed model is the equipped car's), the
  Phase 2c equipment spec and the equipment audit (`GARAGE_EQUIPMENT_AUDIT=1`). On a detached checkout of
  `6d2ec20a`: the two matrix specs 26/26 (10 tracks and the six-course carousel on desktop and on a phone, 4 equipment tests, 5.1 min) and
  the audit 3/3 (9.9 min). Tier cost with the heaviest loadout, NITRO + FLY: High 432 draw calls / 178,751
  triangles, Medium 429 / 189,509, Low 418 / 166,096. Twelve contact sheets, desktop and phone, are in the ignored
  `../audits/garage-equipment-crimson-gt/`; the phone paint sheet was read and every cell shows the GT. An earlier
  run on the branch checkout failed one Coast test because the checkout was fast-forwarded mid-run (see
  `.claude/rules/browser-test-stability.md`); that run is not counted.
  The equipment spec's showcase test assumed the Roadster's default paint; it now reads the equipped car's default
  (the GT's factory red). Under `HERO_CAR` the audit's "procedural" and "GLB" columns both show the GT, and its paint
  rows are the `PAINTS` (seven since Deep Crimson became a shared paint; the factory colour is covered by the GT spec).
- [x] `make verify` and exact-HEAD full CI: closed 2026-11-14 by the owner after discussion, with the suite not
  green.
  - Observed on a detached checkout of `6d2ec20a` (`make verify`, read at browser test 467 of 1163): typecheck
    pass; unit 2764 tests, 2761 pass, 0 fail, 3 skipped; browser suite 9 failures, none in a Crimson GT spec:
    `coast-scenery-browser.spec.js:109`, `endless-highway-browser.spec.js:12` (desktop-en, phone-zh),
    `hazard-captures-browser.spec.js:22` (desktop-en, phone-en), `hero-roadster-race-browser.spec.js:57`,
    `release-video-browser.spec.js:227` (desktop), `spiral-items-browser.spec.js:12` (desktop, phone).
  - The first six reproduced in two runs on develop-level code and are being fixed on
    `fix/develop-red-browser-specs`; the last three are not yet examined.
  - Exact-HEAD full CI runs on `develop` after the merge the owner approved 2026-11-14; no result is recorded here
    yet.
- [x] What's New entry (2026-11-13): the shipped entry is stamped 0.31.0 (2026-11-10) and a new `UPCOMING` entry
  announces the Crimson GT (en, zh-TW). Release-notes tests 30/30; `node scripts/check-release-notes.mjs 0.31.0`
  clean.
- [x] What's New review at `/release`: fresh-eyes review, owner approval and the real-game media a new car needs.
  Closed 2026-11-14 by the owner after discussion.

## By device (repeat per machine; evidence in the ignored `../audits/`)
- [x] Live Blender MCP scene query before the first Blender edit (Task 4's per-device setup).
  - 2026-11-13, one Mac: the transport answered a scene query, but the live session held another checkout's master
    with unsaved changes, so the rebuilt master was not loaded there. Builds ran headless.
  - 2026-11-13, same Mac, later: `get_addon_status` and `get_scene_info` answered (Blender 5.2 LTS, the default
    scene, no file open). No live edit followed: the iteration 9 probes ran headless on scratch copies and were
    not adopted, so the master is unchanged. Another machine repeats the query before its first edit.
- [x] Concept-board parity review (spec v2 §8.1) of the four studio panels on a real-GPU desktop: drafted
  2026-11-13 at `f0599b86` on one Mac desktop (Apple GPU through Metal, not SwiftShader). Composites and the scored
  sheet are in the ignored `../audits/crimson-gt/parity/`. Result: 0 match, 4 close (silhouette and proportions, light
  signatures, atmosphere, colour grade), 3 gap (paint depth and reflections, ground material, effects). Each gap
  names its cause and a proposal; none is accepted yet.
- [x] Real-phone screenshots and frame-time p50/p95 for the new car versus the Roadster (`make phone-diag`): closed
  2026-11-14 by the owner after discussion (the owner's own visual acceptance passed); no real-phone capture or
  frame-time number is recorded here; the checklist is in the ignored `../audits/crimson-gt/phone-checklist.md`.
- [x] Owner visual sign-off on the scored parity sheet: closed 2026-11-14 by the owner after discussion.
