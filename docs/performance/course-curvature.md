# CourseGraph curvature-only sampling

The fixed 60 Hz travel bound checks each player, rival and traffic car's current
segment curvature. The previous call built a position and full orientation
although the bound only reads the cached scalar. The one route sampler/cache
now also exposes that scalar; at a cold knot both paths still run exactly the
same curvature calculation. Renderers, route tables, gates, quality settings
and the car integration did not change.

## Evidence

Baseline: `7c4f9a64d0fffaeabe0a5cb4e01b736605d6d832`.
Candidate: the commit containing this report.

- LOCAL-NODE (24.24.0), isolated sampler: 30,000 deterministic Dune queries per
  run, 21 alternated warmed runs per side, equal aggregate curvature. Median
  **20.22 → 4.63 ms** (77% less for this micro-workload only).
- Regression RED: 1,008 unnecessary `Math.hypot` calls across 336 warmed
  lookups. GREEN: zero orientation roots and canonical curvature at every
  tested knot, branch and out-of-range input on both courses.
- LOCAL-NODE actual gameplay simulation: 7,200 fixed ticks each on Dune
  Tempest (11.63 km, 40 vehicles) and Skyfall Archipelago (12.11 km, 35),
  native track seed, ground-route centre lane, throttle and boost. State
  digest matched each baseline over every tick (car positions, speeds,
  gates, standings, course phase and finish data).
- These numbers are not browser frame time, GPU time, memory, power or
  temperature. Full visual-fidelity and production race/browser checks are
  for integration; no physical device claim.
