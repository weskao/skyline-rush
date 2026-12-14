# Acceptance checklist — vehicle doors

- [x] Confirmed the four car catalog entries, vehicle model IDs and current per-model door styles from develop.
- [x] Generated and inspected six original PNG reference boards; two drafts flagged for structural inconsistencies.
- [x] Supplemented Riftfin T2 with two dedicated hinge-jamb and closed shut-line boards and a focused implementation prompt.
- [x] Saved model-specific reference paths and Blender implementation prompt.
- [ ] Reproduce the floating hinge issue in Garage and Studio, all four vehicles; document actual mesh geometry and closed shutline.
- [ ] Stratosway R2: connected upper A-pillar compound hinge and support mechanism, clean closed seam.
- [ ] Vantaire GT: connected front-jamb upper and lower hinges, clean closed seam.
- [x] Riftfin T2: connected front-jamb upper and lower hinges, clean closed seam. Shared kit (b9450cc0); door-hardware contract incl. "no door hardware stands outside the paint" passes High and Low; AFTER Garage/Studio WebGL matrix (3 viewports × High/Low, every travel step, both doors) matches the baseline camera. Owner art review still open (item below).
- [ ] Cyan Widebody GT: connected front-jamb upper and lower hinges, clean closed seam.
- [ ] Authored Blender masters and reproducible scripts, high and low GLBs; update manifest hashes.
- [ ] RED → GREEN tests for body mount, door-side hinge, continuity, movement endpoints, collision clearance, closed shutline and reversal.
- [ ] Real Garage/Studio captures in both phone orientations and desktop; verify reduced motion, car switches, repeated open/close and all graphics settings.
- [ ] Compare draw calls/geometry/bytes and performance; run relevant test suite, make verify and exact-HEAD CI.
- [ ] Owner art review; no merge, PR or deploy authorized by this documentation task.

No gameplay, GLB, Blender master or door runtime change is made by this reference-only branch commit.

## Baseline check

`node --test tests/module-size.test.js` on the unchanged develop source reported src/GaragePanel.vue at 414 lines (limit 400, exceeded by 14). This source issue predates the reference-only changes and is outside their scope. The next implementation agent must resolve it at its source before completing the normal verification gates; do not raise the cap or hide the failure.
