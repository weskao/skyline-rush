# Tokyo Afterdark: presentation cost over the whole 10 km

Scope: how the `tokyo` map runs and presents on High and Medium (draw submission, streaming hitches, HUD writes,
warm-up before GO), with no change to any graphics tier. Recorded 2026-12-05. One change adopted, one withdrawn
after it failed the visual gate, the rest measured and left alone.

Environment: LOCAL-CHROME headless, 1280x720 DPR 1, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4,
Unspecified Version)", host shared with other sessions (load average 4 to 7 during the runs).
Sides, final run: before = `2474cc41` (the branch tip with the roadside facade, light spill and tower plaza work),
after = `b5614ebd` (the chunk-plan change `aebd7b70` rebased onto it). An earlier run on the base before that work,
`d4c9af66` against `e22e4d05`, is kept below as a second, independent sample (`e22e4d05` is the same change before the
rebase; it is not on the branch).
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

## Where the time goes (before `d4c9af66`, High)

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

## Adopted: one detail blocker per chunk set (`aebd7b70`)

`tokyoDetailBlocker` (`src/tokyo-clearance.ts`) rejects a detail that clashes with a prop or detail of the chunk
before, its own chunk or the chunk after. `streamScenery` built a new blocker for every chunk, so each new chunk
planned three chunks' props and details again. The scene now keeps one blocker per chunk set (`detailBlocks` in
`src/world-tour-scene.js`) and the blocker keeps each chunk's plan.

- Cache key: absolute chunk index. Owner: the scene's chunk set. Bound: `NEAR_CHUNKS` = 32 plans, oldest first (the
  High window is 14 chunks plus one neighbour each side). Invalidation: `clearChunks()` drops the blocker on a
  track, tier or Endless change. The plans are pure functions of `trackId + chunkIndex`.
- Equivalence: `tests/tokyo-clearance.test.js` (*one detail blocker shared by every chunk places the same details as
  a fresh one per chunk*, all 84 chunks, across eviction). Visual gate: all 20 scenes max delta 0, repeat max 0, on both bases.
- Guard: `tests/world-tour-details.test.js` (*streaming the next Tokyo chunk reuses the neighbourhood already
  planned for the chunks before it*): 5,172 reads on the old code (RED), 2,669 now, budget 3,000.

Final run, whole drive, `tokyo-profile.mjs`, CPU submission in ms. The first High pair ran while another session
loaded the host (load average 34.7 at its start, 4 to 6 for the rest); it is kept, not dropped.

| Quality | Metric | before `2474cc41` | after `b5614ebd` |
| --- | --- | --- | --- |
| high | p50 | 4.00 (4.00, 4.00, 4.20) | 4.10 (4.10, 4.00, 4.10) |
| high | p95 | 5.60 (5.80, 5.40, 5.60) | 5.40 (5.60, 5.30, 5.40) |
| high | p99 | 9.00 (9.20, 8.10, 9.00) | 7.20 (8.80, 7.20, 6.80) |
| high | max | 23.6 (27.9, 23.6, 20.1) | 16.1 (18.4, 16.1, 13.9) |
| high | frames over 8 ms | 118 (128, 75, 118) | 44 (116, 44, 36) |
| high | frames over 16.7 ms | 3 (4, 2, 3) | 0 (1, 0, 0) |
| medium | p50 | 3.50 (3.40, 3.50, 3.50) | 3.40 (3.60, 3.40, 3.40) |
| medium | p95 | 4.80 (4.80, 4.80, 5.00) | 4.90 (4.90, 4.80, 4.90) |
| medium | p99 | 6.80 (6.50, 6.80, 7.00) | 6.20 (6.20, 6.10, 6.40) |
| medium | max | 19.0 (20.7, 19.0, 16.7) | 12.7 (11.8, 14.3, 12.7) |
| medium | frames over 8 ms | 24 (25, 24, 22) | 11 (13, 11, 10) |
| medium | frames over 16.7 ms | 1 (2, 1, 1) | 0 (0, 0, 0) |

Final run, home and the first 2,674 m, `thermal-baseline.mjs` (three `thermal-compare.mjs` pairs):

| Scenario | Metric | before `2474cc41` | after `b5614ebd` |
| --- | --- | --- | --- |
| racing | CPU submission p50 ms | 3.7 (3.3, 3.7, 4.3) | 3.2 (3.1, 3.2, 3.7) |
| racing | CPU submission p95 ms | 5.0 (4.7, 5.0, 5.4) | 4.3 (4.2, 4.3, 4.9) |
| racing | GPU frame p50 ms | 5.59 (5.26, 5.86, 5.59) | 5.72 (5.72, 5.26, 5.74) |
| racing | GPU frame p95 ms | 7.06 (7.06, 7.50, 7.05) | 7.25 (7.25, 7.31, 6.84) |
| racing | draw calls p50 | 381 (381, 382, 381) | 381 (382, 381, 381) |
| home | CPU submission p50 ms | 2.8 (2.9, 2.8, 2.8) | 2.9 (2.4, 2.9, 3.6) |
| home | GPU frame p50 ms | 4.68 (5.03, 4.68, 4.53) | 4.59 (4.37, 4.59, 4.69) |
| home | draw calls / triangles | 299 / 186,243 | 299 / 186,243 |

Earlier run on the previous base (`d4c9af66` against `e22e4d05`), same harness, load average 4 to 7:

| Quality | Metric | before `d4c9af66` | after `e22e4d05` |
| --- | --- | --- | --- |
| high | p50 / p95 | 4.00 / 5.20 | 3.90 / 5.10 |
| high | p99 | 7.70 (7.90, 7.70, 7.70) | 7.30 (7.30, 6.30, 7.30) |
| high | max | 18.6 (18.7, 14.8, 18.6) | 15.3 (15.3, 12.4, 17.6) |
| high | frames over 8 ms | 63 (69, 61, 63) | 48 (48, 27, 61) |
| high | frames over 16.7 ms | 1 (3, 0, 1) | 0 (0, 0, 1) |
| medium | p50 / p95 | 3.90 / 5.20 | 3.80 / 5.30 |
| medium | p99 | 6.90 (6.90, 6.90, 7.30) | 6.50 (6.50, 6.40, 6.70) |
| medium | max | 22.4 (23.3, 13.9, 22.4) | 15.2 (17.2, 15.0, 15.2) |
| medium | frames over 8 ms | 36 (36, 36, 39) | 25 (27, 12, 25) |
| medium | frames over 16.7 ms | 3 (4, 0, 3) | 0 (2, 0, 0) |
| racing 2,674 m | CPU submission p50 | 4.0 (4.0, 4.2, 4.0) | 3.6 (3.6, 3.7, 3.4) |
| racing 2,674 m | GPU frame p50 | 5.42 (5.41, 5.87, 5.42) | 5.71 (5.45, 5.95, 5.71) |

Reading:

- The deterministic gain is the work removed: 48% fewer neighbour-plan reads per streamed chunk.
- Final run, per-run values that do not overlap between the sides: max on both tiers (High 20.1 to 27.9 against 13.9
  to 18.4, Medium 16.7 to 20.7 against 11.8 to 14.3), frames over 16.7 ms on both tiers (High 2 to 4 against 0 to 1,
  Medium 1 to 2 against 0), Medium p99 (6.5 to 7.0 against 6.1 to 6.4) and Medium frames over 8 ms (22 to 25 against
  10 to 13). In both runs: Medium p99 and Medium frames over 8 ms.
- Overlapping, so no claim: p50 and p95 everywhere, High p99 (8.1 to 9.2 against 6.8 to 8.8) and High frames over
  8 ms (75 to 128 against 36 to 116; the loaded first pair is 128 against 116), and the 2,674 m CPU submission (lower
  in each of the three pairs, ranges overlap).
- The newer base costs more on High than the old one (frames over 8 ms 63 then, 118 now on the before side): that is
  the added roadside and plaza work plus one loaded pair, not this change, and the two bases were not run interleaved.
- GPU time is unchanged: the change touches no draw, and the racing and home GPU ranges overlap.
- Draw calls 381 or 382 on both sides: the fixture's per-frame draw count already differs by 1 to 2 between two runs
  of one side, and geometry and program counts were identical on every frame of both sides in the earlier run.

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

`tokyo-ui-probe.mjs`, real app, LOCAL-CHROME headless, `b5614ebd`. Frame intervals are headless rAF on a shared
host, not device pacing. One run per cell.

| View | Quality | longest frame Start to GO ms | longest frame, first 3 s ms | programs at GO → +10 s | HUD writes / frame | overlapping HUD pairs |
| --- | --- | ---: | ---: | --- | ---: | --- |
| desktop 1280x720 | high | 400 | 16.8 | 165 → 165 | 4.91 | none |
| phone portrait 390x844 DPR 3 | high | 350 | 16.8 | 165 → 165 | 4.00 | none |
| phone landscape 844x390 DPR 3 | high | 350 | 16.8 | 165 → 165 | 3.90 | none |
| desktop 1280x720 | medium | 383 | 16.8 | 163 → 163 | 4.99 | none |
| phone portrait 390x844 DPR 3 | medium | 383 | 33.3 | 163 → 163 | 3.73 | none |
| phone landscape 844x390 DPR 3 | medium | 350 | 16.8 | 163 → 163 | 3.83 | none |

- No shader program is compiled after GO on either tier: the hidden warm-up covers the map.
- One frame of 320 to 400 ms falls between Start and GO: the race scene build and the hidden warm-up, behind the
  countdown. It is where that work is meant to sit; the phone portrait view showed one 33 ms frame in the first 3 s in 2 of 6
  runs across both bases (headless, DPR 3), not reproduced on the other views.
- HUD writes per frame over 300 racing frames: minimap rival markers (`.route-driver` `cx`/`cy`, 1.8 to 2.9), the
  leaderboard gap text (about 1), the minimap pointer or world transform (0.2), the timer (0.2). All are
  change-guarded. No per-frame write of an unchanged value was found.
- No HUD block overlaps another at the three viewports (the selector set of `tests/race-hud-overlap-browser.spec.js`).
- Scenery pop-in: not changed and not measured as a number here; the stream window and view distance are untouched.

## Equivalence

- `visual-fidelity.mjs`, 20 scenes, `2474cc41` against `b5614ebd` and `d4c9af66` against `e22e4d05`: max delta 0 on
  every scene, repeat max 0, both times.
- Real WebGL stills (`capture-tokyo-relief.mjs`, stations 300, 2000, 3800, 4870, 5600, 8500 and `deck-4900`, `d4c9af66`
  against `e22e4d05`): the real app is not seeded, so two captures of one side already differ (pickup ring phase, race clock);
  the before/after pairs differ by the same kind and amount. Inspected by eye at 8,500 m: same tunnel, props and
  lighting. The stills were not committed.

## Low and Ultra

Not measured. The change is tier-independent code (one blocker per chunk set on every tier); the tables above are
High and Medium only.

## Not run

Physical phone (touch, frame pacing, GPU), thermal and power, `scripts/verify-performance-evidence.mjs` locally (it
needs the CI artifact directory; CI runs it), the full `pnpm run test:browser`.
