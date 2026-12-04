---
paths:
  - "src/pickup-*"
  - "tests/pickup-*"
---

# Road pickup visibility

All four road energy pickup tiers share `pickup-markers.js`, `pickup-art.js` and
`pickup-visibility.js`. Keep model scale and projection-aware halo independent of Low/Medium/High/Ultra,
DPR and dynamic render scale; use logical CSS viewport height and camera projection. Preserve the
near-collection size, ground clearance, reduced-motion behavior, existing instanced pools and
LOD. Projected size must increase, never shrink, as camera depth decreases at fixed projection;
fit distant geometry bounds to the active close geometry on creation/model swap. Never change
simulation collision, reward, respawn or pickup placement to improve readability.
See `docs/designs/road-pickups/README.md` and the pickup visibility/presentation tests.

## The halo never outgrows the model

A pickup is found by its model; the halo only accents it. The halo's range compensation never
exceeds the model's (`pickupVisibilityCaps`: `halo === model`) and its diameter stays at or below
1.7× the model (`PICKUP_HALO_SCALE`, `src/pickup-aura.js`). Fix low readability with the model
cap or the halo's brightness (`pickupHaloLevel`), never by widening the glow.

Trap (2026-12-05): the halo was 2.6× the model with its own 2.8× cap (4.06× on a short landscape
phone), about 10× the model at 150 m. Its additive glow washed over the rival behind it, so players
lost the car ahead on every device. Guard: *the halo never outgrows the model at range* in
`tests/pickup-visibility.test.js`.
