# Tokyo Afterdark street models: before and after (2026-12-07)

Seven model sets are built in parallel (shops, homes, street infrastructure, yatai and shared small
species, rail and station, bus, taxi) and integrated on `feature/track-reference-paths`. This file holds
the baseline taken before any of them was integrated and, once they are in, the matched comparison.

Status: **baseline only**. Nothing is integrated yet; the "after" rows and every timing are not measured.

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

## Not run

- No timing. The host ran eight sessions while the baseline was taken (load average above 50); frame
  times from that state are not evidence. The interleaved ABAB comparison runs after every builder stops.
- No physical iPhone 16 Pro run. Every number here is desktop Chrome on the development machine.
