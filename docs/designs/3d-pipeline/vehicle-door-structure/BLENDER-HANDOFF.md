# Implementation prompt — connected Garage doors on every selectable vehicle

Repository: https://github.com/weskao/skyline-rush/
Work on `feature/vehicle-door-structure-references`. Fetch the latest develop and integrate it into this feature branch first if needed. Do not change develop/main, open a PR, deploy or force-push without owner approval.

## Goal and scope

Use Blender to modify the existing editable 3D vehicle models and their actual door rig/export/runtime integration, so opening and closing each of the four selectable cars in Garage and Studio / vehicle inspection shows a real physical connection. The apparent detached, floating door is the defect. Keep the existing exterior style, car proportions, paint and materials, wheelbase, windows, body features, rear ports, wings, and all driving behavior. This is NOT a general car redesign or interior makeover. Only improve the hinge, door aperture/jamb, door inner edge/thickness, closure seams and necessary connecting parts; preserve all unrelated features.

Read AGENTS.md, CLAUDE.md and relevant rules including .claude/rules/3d-asset-pipeline.md, prop-reuse.md, garage-equipment.md, vehicle-lighting.md, performance.md and performance-review.md. Follow docs/regression-first-workflow.md and docs/designs/3d-pipeline/phase2-model-contracts.md.

## Reference images (repo-relative paths; inspect the actual images)

1. Stratosway R2 / 天航 R2 (`roadster2`):
   - `assets-src/cars/roadster2/door-references/01-dihedral-hinge-linkage.png` — PRIMARY.
   - `assets-src/cars/roadster2/door-references/02-draft-door-section.png` — inner door section and jamb only; IGNORE its four-door overhead drawing.
   - `docs/designs/roadster2-reference/03-rear-quarter-gullwing-open.jpeg`, `docs/designs/roadster2-reference/11-top-front-gullwing-open.jpeg` — existing opening reference.
2. Vantaire GT / 夜鋒 GT (`crimson-gt`):
   - `assets-src/cars/crimson-gt/door-references/01-front-hinge-kinematics.png` — PRIMARY.
   - `assets-src/cars/crimson-gt/door-references/02-draft-door-section.png` — door section only; ignore ambiguous top/full-car open panels.
   - `assets-src/cars/crimson-gt/ref/side.png`, `assets-src/cars/crimson-gt/ref/front_three_quarter.png` — preserve current car identity.
3. Riftfin T2 / 裂鰭 T2 (`riftfin-t2`):
   - `assets-src/cars/riftfin-t2/door-references/01-front-hinge-door-assembly.png` — PRIMARY.
   - `assets-src/cars/riftfin-t2/door-references/02-front-hinge-jamb-closeup.png` — detailed mechanical connection and inner return.
   - `assets-src/cars/riftfin-t2/door-references/03-closed-door-shutline-section.png` — curved cove/body shut line and closing fit.
   - See [RIFTFIN-T2-HANDOFF.md](RIFTFIN-T2-HANDOFF.md) for supplemental instructions.
   - `assets-src/cars/riftfin-t2/matte-gray/03-left-profile.png`, `assets-src/cars/riftfin-t2/matte-gray/08-doors-open.png`, `assets-src/cars/riftfin-t2/04-cockpit.png`.
4. Cyan Widebody GT / 蒼鋒 GT (`cyan-widebody-gt`):
   - `assets-src/cars/cyan-widebody-gt/door-references/01-front-hinge-door-assembly.png` — PRIMARY.
   - `assets-src/cars/cyan-widebody-gt/reference.webp`, `assets-src/cars/cyan-widebody-gt/rear-preview.webp`.

The new images are concept illustrations. Do not blindly trace their angles or proportions or treat the colored hardware as final paint. Measure actual geometry in the existing master and both shipped GLBs. Resolve any disagreement using the actual current vehicle shape and physically feasible connection. Verify each state in the game, not just a rendered still.

## Inspect the actual current implementation first

- Read `src/car-catalog.ts`, `src/roadster-doors.ts`, `src/roadster-door-aperture.ts`, `src/garage-door-control.ts`, `src/garage-model.ts`, `src/garage-model-rig.ts`, `src/model-manifest.ts`.
- For each model ID inspect `assets-src/cars/<model-id>/door-fit.json`, its `<model-id>.blend`, `build.py`, existing review/export scripts and the existing high and low `public/models/cars/<model-id>/<model-id>[-low].glb`. Riftfin's master is Git LFS; materialize the real source before editing, not the pointer. Use Blender MCP where available, or the project's reproducible Blender background scripts. Do not invent successful Blender validation if either is unavailable.
- Current runtime partitions shell/canopy geometry into moving panels and creates preview hinge groups. doorPose() translates the pivot on release and then rotates it. A moving pivot is not a visible body-fixed mechanical connection; existing door_hinge_leaf_l/r trim alone may not supply a continuous path from car to panel. Confirm the actual cause on real meshes and capture a BEFORE screenshot for each car.
- Identify each fixed and moving node, its local transform, parent and material ownership for both LODs. Export authored, genuinely separate door meshes when possible; integrate with the existing shared controller, avoiding double-partitioning an already-separated authored door. Retain a safe procedural fallback and no change to racing behavior.

## 1. Make the connection physically coherent

Model the door-to-body interface in Blender. Use measured existing coordinates (+Y up, -Z forward, model units meters) and mirrored left/right geometry. Use meaningful stable glTF-compatible node names and a common rig contract based on existing names, e.g. door_pivot_l/r, door_leaf_l/r, door_hinge_body_l/r, door_hinge_leaf_l/r, door_hinge_pin_l/r, door_check_strap_l/r (examples: reconcile with existing contracts rather than introducing redundant duplicate nodes).

- Fixed: A-pillar / front jamb or cowl, hinge mounting reinforcement and body-side bracket, rocker/sill, rear aperture and latch striker. Secure the bracket to actual solid body geometry, not a point in empty space.
- Moving: thickened door panel and inner return flange, appropriate side glass/frame and handle, door hinge leaf, latch and movable trim. The hinge leaf is rigidly attached to the inner door at the correct forward edge. The door must not be a zero-thickness detached skin.
- Connecting: visible compact metal pin/clevis and real hinges with overlapping mating surfaces, optionally a check strap or an actuator with both endpoints attached. Within the available space, avoid obvious air gaps or invented disconnected decorative bolts. Use practical scale and shape based on measured jamb.
- No detached components at any frame: mechanism must link the fixed mounting surface through the hinge/links to the moving door throughout closed → released → partially open → fully open and reverse. For a conventional hinge use a single coherent near-vertical axis through upper/lower pins; any minor release motion requires an actual supporting mechanism rather than translating a floating pivot. For the R2, link angle and telescoping strut length must be derived from the same endpoint transforms as the door.
- Do not model a visible connection only in the fully open pose; the same geometry should work through the whole animation. Avoid intersections with front fender, windshield, roof, rear quarter, sill, wheel and door trim; keep the cabin opening plausible (dark inner returns, not see-through voids).

## 2. Per-car hinge types — preserve current identity

- **Stratosway R2**: one dihedral door per side. Front upper A-pillar/cowl-mounted compact compound hinge: a fixed body bracket, real pivot pins and articulated moving link, door-side bracket, optional support strut with anchored endpoints. Outward clearance release, then upward/forward articulation. Keep central canopy spine/windshield and rear body stationary. Fit against the actual door opening; preserve the original exterior glass/roof contour. Do not turn it into a conventional side-hinged or four-door car.
- **Vantaire GT**: conventional outward-swing front hinge. Model top and bottom hinge units co-axial near forward door jamb, with check strap if visible. Preserve fixed rear side intake, sculpted shell, frameless side glass and rocker; no upward motion. Current door-fit yaw target is 0.94 rad, a starting point only.
- **Riftfin T2**: conventional outward-swing front hinge behind front wheel with two hinge units, rear striker and check strap. Preserve the distinctive recessed sculpted side panel; the door skin follows that geometry rather than becoming flat. Preserve fixed roof/canopy structure and rear fins, and keep actual mirror absence. Current yaw target is 1.0 rad, a starting point only.
- **Cyan Widebody GT**: conventional outward-swing front hinge with two stacked metal units and check strap. Preserve existing body-fixed mirror ahead of the front shut plane, B pillar, rear quarter glass, cyan trim and fixed sill. Correct moving door-frame ownership and stripe alignment. Current yaw target is 1.15 rad, a starting point only.

## 3. Correct door lines / shut lines (when necessary)

Inspect the actual closed-door front, rear, sill and upper seam for all four cars. Define a single continuous model-space aperture/door shut-line contour following the curved surface, with consistent plausible gap and matching adjacent contours. Never paint a straight box across a compound-curved body. Preserve body character lines, glass boundaries, side stripe and panel alignment; leave the fixed rear quarter and rocker fixed. Closed door must fit flush without exaggerated black cracks, dents, z-fighting, duplicate outlines, clipping or visibly misaligned paint. The existing side-details/shutline art must not float or remain across the open aperture. Model the recessed jamb and matching inner return flange; use actual seam geometry or the established shared surface-following technique if appropriate, not screen-space lines or painted fixes concealing an incorrect door. Ensure the door outline, panel thickness and trim move with the correct owner; nothing randomly disappears when open. Never broaden shut lines to hide poor fit. Compare closed silhouette and shutline tone against baseline, including all graphics levels.

## 4. Integration, runtime and performance

- Reuse the existing door state and animation controller, lower/upper fit data, materials and model cache; extend the shared rig by model-specific configuration and minimal reusable logic, not four independent controllers. Keep per-preview ownership, independent left/right hierarchy, correct mirrored motion, reduced-motion handling, and cancellation/disposal. Ensure repeated toggling, car switches, paint changes, and LOD switches do not leave parts misplaced or leak resources. Always begin and end in exact closed pose.
- Blender build scripts and editable .blend masters must agree with exported high and low GLBs. Preserve named nodes/pivots, wheels, rear VFX ports and existing manifest/material contracts; do not flatten moving rig nodes in compression. Use the project's per-model export/optimize/check flow and recalculate source and GLB hashes/bytes in the manifest only after validated rebuild. Do not manually patch generated GLBs as sole source. Avoid extra texture sets and unnecessary materials/draw calls; static parts may share material batches, but don't merge across independent animation pivots. Keep the existing triangle/bytes budgets and verify both LODs. Do not change collision, driving physics, paint selection, race models' exterior, unlocks, or unrelated UI.
- Garage and Studio vehicle inspection must display identical connected hinges for the same vehicle and graphics tier. Both closed and open door states should work normally on desktop and mobile, both portrait and landscape, with current door control. Existing cars and future catalog entries should share the same contract.

## 5. TDD / verification and evidence

First reproduce the detached look in Garage and Studio and create RED regression tests that fail on the old implementation. Tests must check geometry and parenting, not just presence of a node or the door's AABB. For every car, left/right, high/low, sample 0%, 10%, 25%, 50%, 75%, 100% and reverse: fixed mount stays stationary; moving mount follows door; pin/clevis and paired link endpoints maintain contact within measured mesh tolerance; strap/strut endpoints remain attached; door/body clearance is valid; both doors close flush with no doubled seam. Sample intermediate angles and verify no penetration of unrelated geometry; test aperture contour/closed seam and visible connectivity on actual WebGL screenshots. RED → minimal GREEN → refactor.

Extend the existing `tests/garage-door-contract.test.js`, `tests/front-hinged-doors.test.js`, `tests/roadster-doors.test.js`, `tests/crimson-gt-doors.test.js`, `tests/door-shutline-tone.test.js` as appropriate; browser coverage includes `tests/garage-roadster-doors-browser.spec.js`, `tests/garage-door-selection-browser.spec.js`, `tests/garage-doors-wheel-rims-browser.spec.js` and actual closed/part/open captures for ALL four cars. Add regression tests rather than weakening old tests.

Verify `node --test tests/module-size.test.js`, focused tests, `pnpm test`, `pnpm run typecheck`, `pnpm run build`, browser checks, `make verify`, and the exact-HEAD remote CI. Run project GLB/hash checks for each LOD. Record real annotated BEFORE/AFTER screenshots in the project evidence system for desktop and mobile portrait/landscape, including closeups from useful hinge-visible angles and whole-car comparison. Record draw calls, triangle counts, bytes and frame-time changes (no invented device evidence). Track each car separately in TODO.md. Do not claim success until visual inspection proves connected doors throughout movement. If a required Blender/LFS/MCP/toolchain or device is unavailable, identify the specific blocker and leave that item open rather than claiming completion. Commit and push only to this feature branch; no PR or merge.

Deliver all four edited masters, reproducible generators, high/low GLBs, manifest and tests, evidence, and the per-car completed/pending checklist. Focus on fixing the actual hinge connection and door seams, not creating unnecessary new visual features.
