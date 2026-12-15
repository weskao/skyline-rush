---
paths:
  - "src/endless-highway.ts"
  - "src/game.js"
  - "src/world.js"
  - "src/course-race-step.ts"
  - "src/elimination.ts"
  - "tests/elimination*.test.js"
  - "tests/elimination*.spec.js"
---

# Classic route parity, Elimination, and Endless Road

- Track modes use the same authored route and main geometry as Classic. Mode-specific rules, hazards, scoring, and optional dynamic additions may change the challenge without silently replacing the base route.
- Elimination keeps the 10-second last-place knockout. If the player crosses the authored finish before being eliminated or becoming the last survivor, use actual crossing order among surviving drivers; a knockout after that crossing must not override the result.
- Only Endless streams the independent highway and ends after `ENDLESS_COLLISIONS`. Keep its distance unbounded and do not assign streamed opponents false sprint finish times. Harbor Circuit remains the closed-lap course; Event Lab and the tutorial keep their own authored flows.
- Guard: `tests/elimination-endless-all-tracks.test.js`, `tests/elimination-endless-browser.spec.js`, and `tests/home-mode-preview-browser.spec.js`. WebGL and physical-device verification are separate from deterministic tests.
