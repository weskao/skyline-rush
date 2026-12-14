# Task 6 — Six new tracks adopt shared pipeline and optional showcase/cover

Part of [../../../superpowers/plans/3d-visual-fidelity-pipeline-plan-v2.md](../../../superpowers/plans/3d-visual-fidelity-pipeline-plan-v2.md) · Spec Phase 4–5 · Scope tags: [README.md](README.md).
Shared recipe (reuse table, ordered steps, traps, checklist): [task-8-track-look-shared-plan.md](task-8-track-look-shared-plan.md).

**Files:** shared loader/manifests established in Task 3; branch-specific scene modules only with owner approval, per-track visual assets, existing showcase modules and tests.
**Produces:** reusable, measured visual assets for Dune Tempest, Monsoon Ruins, Skyfall Archipelago, Volcanic Crown, Stormline Megacity and Frostbite, each aimed at its concept-board panel.
**Look targets (spec v2 Phase 4)** from [../track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg](../track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg):

| Map | Panel | Key look items |
|---|---|---|
| Dune Tempest | middle row, 3rd | sandstorm haze, rock arch, dust spray |
| Monsoon Ruins | middle row, 4th | jungle ruins, waterfall, wet stone road |
| Skyfall Archipelago | bottom row, 1st | floating islands, cloud sea, waterfalls, flight glow |
| Volcanic Crown | bottom row, 2nd | lava rivers, ember light on the car, dark rock |
| Stormline Megacity | bottom row, 3rd | neon towers, rain-slick road reflections, lightning |
| Frostbite Canyon | bottom row, 4th | ice cliffs, frozen waterfall, snow spray and frost on the car |

The [track artwork index](../track-profiles/README.md#phase-45-六張新賽道) includes a redrawn concept overview and four environment views per track, plus CourseGraph route plans, longitudinal profiles, and representative cross-sections. The running-game launch captures remain in the checklist below.

## By project (committed once)
- [ ] Wait until shared pipeline is validated and integrated according to repository branch policy. Don't change sibling map branches from this working branch.
- [ ] Define each map's unique foreground landmarks, reference images, licensed texture sets, world-space scale and deterministic chunk/LOD budgets with its owner.
- [ ] Use reference-led Blender models only for major nearby features and hero landmarks; farther scenery retains low-cost procedural geometry and correct occlusion.
- [ ] Add per-map parity tests for course frames, checkpoints, collisions, flying shortcuts and no missing GLB or pipeline stall. Test weather/fog and game speed separately.
- [ ] Each map reuses the Task 5 shared lighting, post and wet-road pipeline (as listed in [task-8-track-look-shared-plan.md](task-8-track-look-shared-plan.md)), with its own environment, fog and colour grade aimed at its panel. The map owner still defines the landmarks and budgets.
- [ ] Build actual running-game captures for launch/cover assets, only after Phase 2d (and after Task 7 if the owner wants the new car on covers), so they show the cars players actually drive. Generated concept images (e.g. [track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg](../track-profiles/coast/skyline-rush-3d-target-concept-board.jpeg), also the per-map mood source) remain mood-board only; label separate from WebGL proof.
- [ ] Review source asset licensing and owner art approval; exact-HEAD CI.

## By device (repeat per machine; evidence in ignored `../audits/`)
- [ ] Landmark sculpting uses the same per-device Blender/MCP setup as Task 4; re-verify live scene query on that machine first.
- [ ] Measure tier-by-tier across a Mac and a phone; cover captures come from a real running game on a device that passed Phase 0.
- [ ] Per-map concept-board parity review (spec v2 §8.1) on a real-GPU desktop; owner sign-off on each scored sheet.
