---
paths:
  - "src/pickup-*"
  - "src/race-pickup-layout.js"
  - "src/effects.js"
  - "scripts/assets/pickup_kit.py"
  - "public/feature-assets/road-pickups/**"
  - "docs/designs/road-pickups/**"
  - "tests/*pickup*"
---

# Road pickup visibility

All four road energy pickup tiers share `pickup-markers.js`, `pickup-art.js` and
`pickup-visibility.js`. Keep model scale and projection-aware halo independent of Low/Medium/High/Ultra,
DPR and dynamic render scale; use logical CSS viewport height and camera projection. Keep the
base procedural bounds within 2.5 m horizontally on either axis and 3 m vertically, and bound
far-model amplification to preserve the road view. Keep ground clearance, reduced-motion behavior,
instanced pools and LOD. Projected size must increase as camera depth decreases at fixed projection;
fit distant geometry bounds to the active close geometry on creation/model swap. Never change
simulation collision, reward, respawn or pickup placement to improve readability.
See `docs/designs/road-pickups/README.md` and the pickup visibility/presentation tests.
