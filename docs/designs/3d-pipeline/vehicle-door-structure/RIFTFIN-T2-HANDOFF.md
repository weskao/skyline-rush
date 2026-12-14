# Riftfin T2 supplemental Blender implementation prompt

Repository: https://github.com/weskao/skyline-rush/
Branch: feature/vehicle-door-structure-references
Target catalog/model ID: riftfin-t2 (裂鰭 T2).

Fix the physically disconnected/floating Riftfin T2 doors in the actual Garage and Studio vehicle inspection views. The core task is the vehicle-to-door hinge connection and closed door fit, not a redesign. Follow [BLENDER-HANDOFF.md](BLENDER-HANDOFF.md) for the shared four-car requirements.

## Visual references

- `assets-src/cars/riftfin-t2/door-references/01-front-hinge-door-assembly.png` — overall conceptual assembly, door positions and section.
- `assets-src/cars/riftfin-t2/door-references/02-front-hinge-jamb-closeup.png` — body-fixed front jamb, door-mounted leaf, aligned hinge pins, check strap, edge/return section.
- `assets-src/cars/riftfin-t2/door-references/03-closed-door-shutline-section.png` — curved cove shut line, panel ownership and closure section.
- `assets-src/cars/riftfin-t2/matte-gray/03-left-profile.png`, `assets-src/cars/riftfin-t2/matte-gray/08-doors-open.png`, `assets-src/cars/riftfin-t2/04-cockpit.png`: pre-existing reference art. The game model currently has NO mirrors, so do not add them merely because old art depicts them.
- `public/feature-assets/garage-public/car-picker/riftfin-t2@3x.webp`: actual catalog appearance at this reference baseline.

Concept boards are not measured CAD or verified in-game captures. Measure the actual mesh and existing `door-fit.json` for all dimensions; preserve the game's actual shape if artwork differs. Color highlights on hardware are explanatory, not new vehicle paint. Two preliminary supplemental full-car drawings depicted ambiguous/detached hinges and one incorrectly placed A-pillar striker; they were rejected rather than committed. Use the final focused local hinge and shut-line boards; the actual rear/B-pillar body striker belongs at the rear edge of the opening, not the front jamb.

## 1. Inspect the existing model and shared runtime

Materialize actual Git LFS masters `assets-src/cars/riftfin-t2/riftfin-t2.blend` and, if required by the generator, `assets-src/cars/riftfin-t2/riftfin-t2-tripo.blend` (do not treat LFS pointer files as Blender). Inspect `assets-src/cars/riftfin-t2/build.py`, `assets-src/cars/riftfin-t2/door-fit.json`, `public/models/cars/riftfin-t2/riftfin-t2.glb` and `public/models/cars/riftfin-t2/riftfin-t2-low.glb`.

Inspect `src/roadster-doors.ts`, `src/roadster-door-aperture.ts`, `src/garage-door-control.ts`, `src/garage-model.ts`, `src/garage-model-rig.ts`, `src/model-manifest.ts`. Verify model-space geometry and hierarchy in Garage and Studio. Current runtime partitions body and glass_canopy; a pivot node or moving door_hinge_leaf_l/r alone is not proof of a visible body-to-door connection. Trace the actual cause and capture BEFORE screenshots.

## 2. Actual Riftfin front-hinge connection

- This is a conventional outward-swinging front-hinged coupe, exactly one independent door per side. Do not give it a dihedral/scissor/gullwing lift. Current `door-fit.json` uses pivot [0.964, 0.62, -0.76] (mirrored per side), release [0, 0] and yaw target 1.0 rad (~57 degrees). These are existing model-space parameters, not measured hardware dimensions; measure and calibrate to the actual mesh. Correct front edge stays near the fixed A-pillar/front jamb behind the front wheel; only the rear edge swings out.
- Build a recessed fixed jamb/hinge mounting reinforcement that physically intersects or bolts to real solid body structure. Fit separate upper and lower compact body hinge leaves on a common near-vertical hinge axis; separate **moving** leaves must bolt to real thickened door inner returns. Model actual aligned metal hinge pins and overlapping mating interfaces. Do not place hinge-looking decoration floating on either mesh.
- Include a minimal check strap if appropriate, and animate it with connected fixed and moving endpoints. Rigid body mount stays fixed. Moving mount follows the door. Hinge/strap geometry must maintain visible continuity through the entire sweep. A translation/outward release is only appropriate with a real supported mechanism; retain a simple stationary pivot when a fixed hinge can provide clearance.
- The moving door skin must retain the characteristic sculpted recessed cove/concave side surface. Model actual thickness and an inner return/flange between skin and hinge. Keep the original smooth organic body, dark bubble canopy, fixed roof spine, rear quarter and rear fins, fixed rocker/sill, three-hole disc wheels, two rear exhausts and no mirrors. No additional wing, mirrors, cosmetic redesign, new paint or engine features. Preserve other existing exterior apertures and lights.

## 3. Shut lines and panel ownership

Follow the actual curved cove and body stations for a coherent door perimeter from front A-pillar seam through lower sill, rear jamb and upper side glass. Preserve the original sculpted shape instead of flattening the door or cutting a straight rectangular seam into the curved flank. Existing curvature and character lines must continue across the closed seam.

Use a subtle uniform physically plausible dark panel gap, matching door aperture and real inner jamb return, with flush outer skin and correctly placed seal and latch. Do not widen to a conspicuous black crack or use glowing/stylized lines. No double shut lines, floating trim, z-fighting, sawtooth edges, glass/body overlap, detached seam geometry or left-behind door skin. Any side glass, handle and door-owned trim follow the moving leaf; the fixed canopy center/spine, windshield, rear glazing/quarter, rocker and rear intake remain stationary. Match required topology and clearance in both LODs.

## 4. Integration, testing and delivery

Use the existing shared door animation/controller and reusable model rig. Separate authored moving meshes coherently; avoid cutting or moving them a second time at runtime. Respect left/right mirrored transforms, exact closed pose, repeated toggles, preview car switching, paint, conservative memory/draw-call budgets and Low/High LOD. Keep driving physics, wheel/wing/port anchors, renderer and other cars unchanged.

Write RED tests before changing models/runtime. For both sides and both LODs sample 0%, 10%, 25%, 50%, 75%, 100%, then reverse. Assert geometry/transform and physical contact at the fixed jamb, pin, moving mounting surface and linkage endpoints, not just node presence. Check the door aperture and original cove profile in closed state, no unintended interpenetration throughout sweep, fixed roof/sill continuity, and clean shut line. Test repeated open/close, changing car/paint/quality and reduced motion. Real Garage and Studio BEFORE/AFTER WebGL captures are required at hinge-visible angles, desktop and mobile portrait/landscape. Use the shared all-car test and performance gates. Run existing relevant unit/browser tests, GLB validation, make verify and exact-HEAD CI; resolve pre-existing module-size failure at source if still present when implementing, do not weaken gate.

Deliver edited Blender masters, generator, validated High/Low GLBs, manifest, tests and evidence. No unrelated source changes and no merge/PR/force-push. All remaining selectable vehicles stay within the shared implementation scope.
