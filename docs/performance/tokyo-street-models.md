# Tokyo Afterdark street models: before and after (2026-12-07)

Seven model sets were built in parallel (shops, homes, street infrastructure, yatai and shared props,
rail and station, bus, taxi) and integrated on `feature/track-reference-paths`.

## Medium software WebGL at the start

The Phase 5 Tokyo browser case was run on both commits with Chrome 158 and SwiftShader on the same Apple M4
Mac, at 1440×900 CSS pixels, DPR 0.25, Medium cinematic, with the game's 30 FPS preference. Scenery is the
frame total minus the player and rival triangles. Moving and parked traffic remain in the scenery count.

| Commit | Draw calls | Frame triangles | Player and rival triangles | Scenery triangles |
| --- | ---: | ---: | ---: | ---: |
| Before street models, `42d175b4` | 422 | 103,012 | 21,512 | 81,500 |
| Integrated street models, `1a78f6d9` | 466 | 156,593 | 21,704 | 134,889 |

The integrated base adds 44 draw calls (+10.4%) and 53,389 scenery triangles (+65.5%) in this test. The Chrome
software runs were under concurrent host load. No frame-time improvement can be inferred from them.

## Baseline (base `42d175b4`)

Deterministic counts, `LOCAL-CHROME`, start line (34.5 m), 1440x900, DPR 1, one frame after 120 settle
frames, player and rival cars included:

```sh
PLAYWRIGHT_PORT=5288 ATTR_VIEWPORT=1440x900 ATTR_DPR=1 ATTR_QUALITY=<tier> ATTR_FRAMES=1 ATTR_SETTLE=120 \
  node scripts/draw-attribution.mjs tokyo:racing
```

| Tier | Draw calls | Triangles | Programs |
| --- | ---: | ---: | ---: |
| Low | 390 | 68,726 | 93 |
| Medium | 426 | 108,151 | 112 |
| High | 518 | 183,736 | 114 |

Kit GLB `public/models/tokyo-afterdark/tokyo-afterdark.glb`: 332,348 B (manifest budget 345,000 B).

Stills, pinned poses, traffic off (`scripts/capture-tokyo-relief.mjs`): 13 stations
(300, 700, 1000, 2000, 2800, 3800, 4870, 5000, 5600, 7600, 8500 m, shortcut A at 2,300 m, shortcut B at
7,600 m) in four views: 1440x900 High, 1440x900 Medium, 390x844 High, 844x390 High. 52 PNGs, kept locally
under `.artifacts/tokyo-integrate/before/` (git-ignored, not in the repository).

## Matched desktop comparison

Chrome 158 used Apple M4 ANGLE Metal, 1440×900, DPR 1, seed 12345 and the same camera and driving inputs on
`42d175b4` and `1a78f6d9`. Counts are at 34.52 m from `draw-attribution.mjs`. Draw calls include all passes.
Triangles come from the scene pass. Ultra uses High geometry with the Ultra flag enabled.

| Tier | Draw calls before → after | Scene triangles before → after | Shader programs before → after |
| --- | ---: | ---: | ---: |
| Low | 390 → 418 | 68,726 → 97,288 | 93 → 100 |
| Medium | 426 → 467 | 108,183 → 163,654 | 112 → 116 |
| High | 516 → 591 | 183,528 → 247,618 | 114 → 118 |
| Ultra | 516 → 591 | 183,528 → 247,618 | 114 → 118 |

The repeated comparison seeds visual randomness. That accounts for the small differences from the original
Medium and High baseline table. In the matched Medium snapshot, traffic went from 6,930 to 48,564 triangles.
The taxi accounted for 36,420 and the bus for 9,072 of the integrated traffic triangles. The infrastructure GLBs
accounted for 13,932 scene triangles. Draws without any passing occlusion sample carried 15,362 → 24,362
triangles, including 7,406 shortcut triangles on each revision.

Three alternating desktop runs per revision and tier timed 120 fixed-step frames over 33.73–136.25 m. Values
below are the median of per-run p95s in milliseconds. The host's one-minute load ranged from 23 to 59.4, and
each run yielded three asynchronous GPU timing samples. CPU and GPU differences are exploratory.

| Tier | Frame interval p95 before → after | CPU submission p95 before → after | GPU p95 before → after |
| --- | ---: | ---: | ---: |
| Low | 16.7 → 16.7 | 6.7 → 7.3 | 3.84 → 2.96 |
| Medium | 16.8 → 16.8 | 7.3 → 8.8 | 7.72 → 11.65 |
| High | 16.8 → 16.8 | 8.8 → 10.3 | 8.15 → 16.16 |
| Ultra | 16.7 → 16.8 | 7.8 → 7.4 | 8.17 → 8.26 |

Physical iPhone 16 Pro GPU, sustained frame time, heat and battery are open. Xcode could see the USB-connected
phone but reported error −27 and required an unlocked device with Developer Mode.
