# Prompt: improve Skyline Rush’s Tianhang R2

Implement the **vehicle exterior asset update**, not another concept drawing. Work in the
existing `feature/roadster2-reference-fidelity` branch of
`https://github.com/weskao/skyline-rush`. Start from the current head. Do not open a PR,
merge, force-push, deploy, or modify any other branch. The branch already has the
it8 rear rebuild (`2f054f6`); retain it as the baseline, check it against the new close-ups,
and change only remaining mismatches. Do not revert the current rear assets.

**Target:** the white, second-generation Tesla Roadster Thrust exterior as photographed at
the October 2026 unveiling. Model the physical production-intent prototype, not the rounded
2017 concept, a display shell, the flight stunt mule, or an edited press render. Use the photo
sources in this folder’s `README.md` as the ground truth. The generated photo-view
and detail plates are construction aids, not measurements. The previous pass’s unobstructed
side silhouette and A–H sections are useful hypotheses, not OEM data.

1. **Baseline before editing.** Read `assets-src/cars/roadster2/asset-brief.md`,
   `assets-src/cars/roadster2/build/roadster_body.py`, the existing build/bake/export workflow,
   the `gate/` scripts and the current Three.js rig. Render the current Blender model
   in front, rear, left/right profile, top, and both 3/4 views. Also capture the actual
   Garage and gameplay chase cameras with matched FOV and pose. Stow the wing and shut the
   doors for the road-state comparison; use a separate image set for deployed states.
2. **Register photos, not AI drawings.** Align each real photo independently with a
   perspective camera solve using wheel hubs, tire contact and fixed fascia landmarks.
   Compare the side silhouette, wheelbase-normalized roof/overhang, shoulder crease,
   fender openings and front/rear width. Crop or mask occluded, overexposed or variant-only
   regions before silhouette scoring. Never invent an unseen dimension or publish
   “100% matching” when no calibrated views or OEM CAD exist.
3. **Build the exterior surfaces.** Prioritize the 2026 car's cab-forward low wedge,
   broad nearly flat hood, compact nose, single narrow white daytime blade and the
   flush triangular headlamp covers. If the game shows lamps on, show the pockets
   only in that distinct state; do not carve permanently illuminated triangles into
   the default model. Carry one continuous shoulder line from the front fender past
   the small aft-of-wheel camera/indicator into the broad tail. Keep the dark upper
   glazing and rear sail planes distinct, the sill low and dark, and the wheel stance
   photo-matched without scaling tires to mask poor body proportions. At the back,
   model a single thin red strip, clean stowed wing seam, separate plate recess and
   recessed dark openings where verified in the matching photo. Do not turn them
   into oversized protruding exhaust tips. For the selected physical Thrust car, follow
   the six-spoke and rear-valance specification below, not the older five-spoke sketch.

4. **Preserve game contracts.** Keep the current meter scale and Three.js nose at
   `-Z` (Blender `+Y`), wheel centers, ride height/ground clearance, collision and
   camera behavior, existing named pivots, wing range, cosmetic VFX sockets and
   material/paint hooks. If a visual change conflicts with a fixed anchor, preserve
   the game contract and report the visible deviation; do not silently alter
   gameplay, camera lens or collider. Any new visible door/lamp articulation must
   be an optional separate state and must not change the default body or the rig contract.
5. **Ship through the reproducible asset pipeline.** Update the editable mesh and
   procedural builder, regenerate the .blend plus the existing optimized standard and
   low GLBs, and update the relevant size/asset manifests if required. Preserve
   separate movable parts and shared materials. Record triangle counts, file size and
   draw calls before and after at both tiers. Stay within the current asset budgets;
   avoid new runtime textures or draw calls unless the visible improvement warrants
   the measured cost. Reference photos are not shipping game assets.
6. **Verify and report.** Write a regression for each existing visual or model defect
   fixed. Run `node --test tests/roadster-fidelity.test.js`, type checks, the current
   asset rig/budget checks, and Roadster Garage and race browser checks. Exercise
   both GLB tiers and the non-Roadster fallback; inspect close-ups at fenders, lamp
   seams, wing stow/deploy and cosmetic effects. Present matched before/after
   overlays with per-view silhouette IoU, priority anchors, remaining differences
   and any skips. The old gate scores are historical and based on different references:
   first establish a new baseline. Commit verified work only to the named branch;
   don't wait for hosted CI before continuing other local work, and don't label
   unrun tests as passing.


## Close-up specification: rear and wheels

Use `03-rear-wheel-detail.svg` with the real source photos listed in this folder.
Treat its face-on presentation as a modelling aide, not a dimensional scan.

**Rear, from top to bottom**
- Model a low, stowed rear deck that ends on a broad, clean transverse edge. Keep the
  wing panel's shut line separate from the tail lamp. In road mode there is no exposed
  wing support or gap to the sky; test raised wing as a separate rig state.
- Inset one thin horizontal red strip into the glossy black fascia. Carry its line to
  the corners with restrained side return, not a full red bumper or multiple stacked
  LEDs. Keep stop-light intensity and emissive falloff under the existing rig;
  compare an unlit material pass and the lit pass separately.
- Below the lamp, shape the angled body-color face and a distinct blank plate recess.
  The technical plate blanks the lettering for clarity; preserve the game’s existing RDSTR
  treatment unless explicitly asked to restyle it, and do not add Tesla branding. Preserve
  the upward taper of the white piece against the dark lower corners.
- Build a dark carbon-look surround with chamfered upper shoulders; within it place
  four small dark short sleeves with thin warm-silver metal lips. They extend slightly
  from the recess itself, but do not project like long exhaust pipes past the outer
  bumper. The larger dark lower duct openings and diffuser fins are a distinct layer
  beneath the upper row. Model only the documented visible forms, not internal hardware.
- Compare the chase camera and rear near-orthographic view with the wing both stowed
  and deployed; verify visible clearance and rear lamp readability without overbloom.

**Wheels**
- On the photographed Thrust prototype, reproduce **six** thick, swept, graphite-black
  primary spokes, separated by broad recessed silver-gray face fields. A beveled highlight
  on a spoke is not another spoke; the silver fields are not the raised spokes. Match
  the slight sweep, the fork-like facet/relief, the thin outer dark lip, and small
  low-contrast center cap. Do not infer an exact bolt pattern, offset or wheel diameter
  from an angled image.
- Keep tire sidewalls distinct from the rim: low profile, black satin rubber, softly
  rounded shoulder, no chrome and no heavy contrast lettering. The press report identifies
  the tires on that prototype, but don't infer tire dimensions or change game tire size
  to match a crop. Use the real front and rear wheel photos separately; don't substitute
  a different reveal wheel package or guess an exact stagger.
- Make the rim and tire rotate with each existing wheel pivot; keep the visually
  distinguishable brake rotor/caliper behind the wheel face and the caliper out of
  the spinning group if modelled. Verify steering lock, suspension travel and tire-wall
  clearance in front/rear 3/4, then keep the six-spoke silhouette in the low GLB tier.
