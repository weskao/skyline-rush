# Tokyo Afterdark: presentation cost over the whole 10 km

Scope: how the `tokyo` map runs and presents on High and Medium (draw submission, streaming hitches, HUD writes,
warm-up before GO), with no change to any graphics tier. Recorded 2026-12-05. One change adopted, one withdrawn
after it failed the visual gate, the rest measured and left alone.

Environment: LOCAL-CHROME headless, 1280x720 DPR 1, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4,
Unspecified Version)", host shared with other sessions (load average 4 to 7 during the runs).
Sides: before = `d4c9af66`, after = `e22e4d05` (the chunk-plan change `93e7de87` plus the measurement scripts).
Every table is 3 interleaved runs per side (before, after, before, …), a fresh page per run; a cell is the median of
the three per-run values with the three values in brackets.

Not measured: a physical phone, a physical-GPU soak, power, temperature. Nothing here is a thermal or power claim.

## Harnesses

- `node scripts/tokyo-profile.mjs tokyo <quality> --frames N --json <file>`: drives the whole course in the
  fixed-step fixture (`tests/fixtures/draw-attribution.html`, `Math.random` reseeded after `createWorld`) and
  records `composer.render` CPU submission time per frame. High 9,000 frames covers the 10 km; Medium 4,500 frames.
- `node scripts/thermal-baseline.mjs tokyo` + `scripts/thermal-compare.mjs`: home and the first 2,674 m of the race,
  1,800 frames each, CPU submission through `createDeepPerf` and GPU time through the asynchronous WebGL2 timer
  query (`createGpuTimer`).
- `node scripts/tokyo-cpu-profile.mjs`: a Chrome CPU profile of the same drive, for attribution only.
- `node scripts/tokyo-ui-probe.mjs [quality]`: the real app at three viewports (HUD writes, overlap, Start to GO).
- `node scripts/final-report/visual-fidelity.mjs <out> base=<checkout> candidate=<checkout>`: the 20-scene gate.

## Where the time goes (before, High)

| Finding | Number | Source |
| --- | --- | --- |
| Whole-drive CPU submission | p50 4.00 ms, p95 5.20, p99 7.70, max 18.6; 63 frames over 8 ms and 1 over 16.7 ms of 7,378 racing frames | `tokyo-profile.mjs` |
| GPU frame time, racing | p50 5.42 ms (5.41, 5.87, 5.42), p95 6.4 to 6.9 | `thermal-baseline.mjs` |
| GPU frame time, home | p50 4.61 ms (4.34, 4.61, 5.22) | `thermal-baseline.mjs` |
| Hitch frames sit on 120 m chunk boundaries | 35 chunk builds in the drive; `detailSetPlan` 213 ms of them, `landmarkSafePlan` 74 ms, `poolStaticChunks` 51 ms, `createTokyoStreets` 39 ms (CPU profile, sampled) | `tokyo-cpu-profile.mjs` |
| Detail placement re-planned its neighbours for every chunk | 5,172 neighbour-plan reads to stream three new chunks | `tests/world-tour-details.test.js` counter |
| The GLB car is drawn twice per primitive | 10 blended double-sided materials on 48 primitives: back pass then front pass, each a program lookup; about 14% of active CPU samples and the largest allocator | CPU profile, `renderer.info` |

No frame of the High drive is GPU-bound at this viewport (GPU p95 under 7.2 ms); the cost that reaches the player is
CPU submission and the chunk-boundary hitch.

## Adopted: one detail blocker per chunk set (`93e7de87`)

`tokyoDetailBlocker` (`src/tokyo-clearance.ts`) rejects a detail that clashes with a prop or detail of the chunk
before, its own chunk or the chunk after. `streamScenery` built a new blocker for every chunk, so each new chunk
planned three chunks' props and details again. The scene now keeps one blocker per chunk set (`detailBlocks` in
`src/world-tour-scene.js`) and the blocker keeps each chunk's plan.

- Cache key: absolute chunk index. Owner: the scene's chunk set. Bound: `NEAR_CHUNKS` = 32 plans, oldest first (the
  High window is 14 chunks plus one neighbour each side). Invalidation: `clearChunks()` drops the blocker on a
  track, tier or Endless change. The plans are pure functions of `trackId + chunkIndex`.
- Equivalence: `tests/tokyo-clearance.test.js` (*one detail blocker shared by every chunk places the same details as
  a fresh one per chunk*, all 84 chunks, across eviction). Visual gate: all 20 scenes max delta 0, repeat max 0.
- Guard: `tests/world-tour-details.test.js` (*streaming the next Tokyo chunk reuses the neighbourhood already
  planned for the chunks before it*): 5,172 reads on the old code (RED), 2,669 now, budget 3,000.

Whole drive, `tokyo-profile.mjs`, CPU submission in ms:

| Quality | Metric | before `d4c9af66` | after `e22e4d05` |
| --- | --- | --- | --- |
| high | p50 | 4.00 (4.00, 3.90, 4.00) | 3.90 (3.90, 3.80, 4.30) |
| high | p95 | 5.20 (5.20, 5.30, 5.10) | 5.10 (5.00, 5.10, 5.60) |
| high | p99 | 7.70 (7.90, 7.70, 7.70) | 7.30 (7.30, 6.30, 7.30) |
| high | max | 18.6 (18.7, 14.8, 18.6) | 15.3 (15.3, 12.4, 17.6) |
| high | frames over 8 ms | 63 (69, 61, 63) | 48 (48, 27, 61) |
| high | frames over 16.7 ms | 1 (3, 0, 1) | 0 (0, 0, 1) |
| medium | p50 | 3.90 (3.90, 3.80, 4.00) | 3.80 (3.90, 3.80, 3.80) |
| medium | p95 | 5.20 (5.30, 5.20, 5.10) | 5.30 (5.30, 5.60, 5.10) |
| medium | p99 | 6.90 (6.90, 6.90, 7.30) | 6.50 (6.50, 6.40, 6.70) |
| medium | max | 22.4 (23.3, 13.9, 22.4) | 15.2 (17.2, 15.0, 15.2) |
| medium | frames over 8 ms | 36 (36, 36, 39) | 25 (27, 12, 25) |
| medium | frames over 16.7 ms | 3 (4, 0, 3) | 0 (2, 0, 0) |

First 2,674 m, `thermal-baseline.mjs` (three `thermal-compare.mjs` pairs):

| Scenario | Metric | before `d4c9af66` | after `e22e4d05` |
| --- | --- | --- | --- |
| racing | CPU submission p50 ms | 4.0 (4.0, 4.2, 4.0) | 3.6 (3.6, 3.7, 3.4) |
| racing | CPU submission p95 ms | 5.3 (5.2, 5.4, 5.3) | 4.9 (4.9, 5.0, 4.7) |
| racing | GPU frame p50 ms | 5.42 (5.41, 5.87, 5.42) | 5.71 (5.45, 5.95, 5.71) |
| racing | GPU frame p95 ms | 6.40 (6.40, 6.90, 6.38) | 7.04 (7.14, 6.85, 7.04) |
| racing | draw calls p50 | 381 (381, 381, 381) | 380 (380, 380, 380) |
| home | CPU submission p50 ms | 3.5 (2.5, 3.5, 3.6) | 3.5 (3.5, 3.6, 3.5) |
| home | GPU frame p50 ms | 4.61 (4.34, 4.61, 5.22) | 4.34 (4.34, 4.34, 4.33) |
| home | draw calls / triangles | 293 / 183,521 | 293 / 183,521 |

Reading:

- The deterministic gain is the work removed: 48% fewer neighbour-plan reads per streamed chunk.
- Runs that do not overlap between the sides: p99 on both tiers (High 7.7 to 7.9 against 6.3 to 7.3, Medium 6.9 to
  7.3 against 6.4 to 6.7), Medium frames over 8 ms (36 to 39 against 12 to 27), and the 2,674 m CPU submission p50
  and p95. Runs that overlap, so no claim: p50 and p95 of the whole drive, High frames over 8 ms (61 to 69 against
  27 to 61), max, frames over 16.7 ms.
- GPU time is unchanged: the change touches no draw. The racing GPU ranges overlap; the home GPU p50 difference is
  inside the before side's own spread.
- Draw calls 381 against 380 is not the change: the fixture's per-frame draw count already differs by 1 to 2
  between two runs of one side (330 of 7,378 frames between two before runs), and geometry and program counts are
  identical on every frame of both sides.

## Rejected

| Candidate | Evidence | Why not |
| --- | --- | --- |
| Draw the GLB car's blended double-sided materials in one pass (`forceSinglePass`) | Removed about 48 draws and their program lookups per frame. Visual gate against `d4c9af66`: `m-home-coast` max 43 (6 px), `d-home-coast` 35, `m-home-tokyo` 20, `m-photo-tokyo` 16, `d-photo-tokyo` 50, `d-race-volcanic-crown-ultra` 37, `m-race-coast` 5, `m-race-taipei` 3, repeat max 0 on each. Limited to `paint/trim/glass/lamp/fan` it still gave 33 to 35; to `nozzle/carbon/light/rim/tire`, 43 and 16 | Not pixel-equal on any subset (back and front faces tie in depth, the pass order decides). Committed, measured, then removed from the branch. A later attempt must keep the back-then-front order; noted in `.claude/rules/performance-review.md` |
| Merge road decal and roadside window draws across chunks | `docs/performance/tokyo-relief.md`: +35 to +41 draws, CPU submission ranges overlap | Already rejected there; no time to win, and merging blended quads across chunks changes their order |
| Freeze `matrixAutoUpdate` inside visible chunks | `docs/performance/scene-streaming.md` (item 6), `docs/performance/cpu-submission.md` | Rejected there earlier; not re-measured here |
| Cache or pre-build `poolStaticChunks`, `landmarkSafePlan`, `createTokyoStreets` across chunks | 51, 74 and 39 ms over 35 builds (about 1.5 to 2 ms per build each, sampled) | After the adopted change no single one puts a frame over 16.7 ms in 2 of 3 runs; spreading a build over frames would show scenery later (pop-in), which is a presentation change |
| Coarser minimap marker positions or a slower leaderboard gap | HUD probe below: 3.5 to 5.1 writes per frame, all through `setIfChanged` / `setHudText` | Each write is a value that changed on screen; writing less is a visible change, and HUD cost is not in the profile's top entries |
| Per-frame allocations in `trackFrame` / effects | Heap growth about 1,500 KiB per frame on both sides (estimate from `usedJSHeapSize`) | Not attributed to one owner by this pass; left unmeasured rather than guessed |

## UI and UX on this map

`tokyo-ui-probe.mjs`, real app, LOCAL-CHROME headless, `e22e4d05`. Frame intervals are headless rAF on a shared
host, not device pacing. One run per cell.

| View | Quality | longest frame Start to GO ms | longest frame, first 3 s ms | programs at GO → +10 s | HUD writes / frame | overlapping HUD pairs |
| --- | --- | ---: | ---: | --- | ---: | --- |
| desktop 1280x720 | high | 383 | 16.8 | 165 → 165 | 4.77 | none |
| phone portrait 390x844 DPR 3 | high | 350 | 16.8 | 165 → 165 | 4.21 | none |
| phone landscape 844x390 DPR 3 | high | 367 | 16.8 | 165 → 165 | 3.83 | none |
| desktop 1280x720 | medium | 367 | 16.8 | 163 → 163 | 5.06 | none |
| phone portrait 390x844 DPR 3 | medium | 333 | 16.8 | 163 → 163 | 3.61 | none |
| phone landscape 844x390 DPR 3 | medium | 333 | 16.8 | 163 → 163 | 3.96 | none |

- No shader program is compiled after GO on either tier: the hidden warm-up covers the map.
- One frame of 320 to 400 ms falls between Start and GO: the race scene build and the hidden warm-up, behind the
  countdown. It is where that work is meant to sit; an earlier portrait run showed one 33 ms frame in the first 3 s
  that the repeat did not.
- HUD writes per frame over 300 racing frames: minimap rival markers (`.route-driver` `cx`/`cy`, 1.8 to 2.9), the
  leaderboard gap text (about 1), the minimap pointer or world transform (0.2), the timer (0.2). All are
  change-guarded. No per-frame write of an unchanged value was found.
- No HUD block overlaps another at the three viewports (the selector set of `tests/race-hud-overlap-browser.spec.js`).
- Scenery pop-in: not changed and not measured as a number here; the stream window and view distance are untouched.

## Equivalence

- `visual-fidelity.mjs`, `d4c9af66` against `e22e4d05`, 20 scenes: max delta 0 on every scene, repeat max 0.
- Real WebGL stills (`capture-tokyo-relief.mjs`, stations 300, 2000, 3800, 4870, 5600, 8500 and `deck-4900`, both
  sides): the real app is not seeded, so two captures of one side already differ (pickup ring phase, race clock);
  the before/after pairs differ by the same kind and amount. Inspected by eye at 8,500 m: same tunnel, props and
  lighting. The stills were not committed.

## Low and Ultra

Not measured. The change is tier-independent code (one blocker per chunk set on every tier); the tables above are
High and Medium only.

## Not run

Physical phone (touch, frame pacing, GPU), thermal and power, `scripts/verify-performance-evidence.mjs` locally (it
needs the CI artifact directory; CI runs it), the full `pnpm run test:browser`.
