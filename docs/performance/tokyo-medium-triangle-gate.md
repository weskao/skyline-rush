# Tokyo Afterdark: the Medium scenery triangle gate

The owner chose on 2026-12-07 to set the Tokyo limit from a measurement after the street models were integrated.
The new ceiling is **140,000 scenery triangles** for the Tokyo 1440×900 Medium software WebGL record.

## The gate

`scripts/verify-performance-evidence.mjs` checks `triangles − carTriangles`. The camera, traffic, sampled
viewport, draw-call check, other tracks and all 35 required records still follow the same verification path.
`tests/phase5-world-tour-browser.spec.js` samples the cinematic preset about 1.7 s after GO. The previous
ceiling was 40,833 × 1.65 = 67,374.45.

| Evidence | Class | Commit | Triangles | Cars | Scenery | Draws |
| --- | --- | --- | --- | --- | --- | --- |
| Task 8e record | SOFTWARE-WEBGL-CI | 2026-12-03 | — | — | 60,937 | 507 |
| CI run 47808908616 | SOFTWARE-WEBGL-CI | `61913122` | 111,578 | 21,512 | 90,066 | 428 |
| Probe below | LOCAL-CHROME | `42d175b4` | 108,151 (scene pass) | — | — | 426 |
| Phase 5 | LOCAL-CHROME SwiftShader | `42d175b4` | 103,012 | 21,512 | 81,500 | 422 |
| Phase 5 | LOCAL-CHROME SwiftShader | `1a78f6d9` | 156,593 | 21,704 | 134,889 | 466 |
| Phase 5 | LOCAL-CHROME SwiftShader | `3e043c78` | 151,863 | 22,184 | 129,679 | 445 |
| Phase 5 repeat | LOCAL-CHROME SwiftShader | `3e043c78` | 156,529 | 21,704 | 134,825 | 445 |
| Phase 5 repeat | LOCAL-CHROME SwiftShader | `3e043c78` | 140,709 | 21,512 | 119,197 | 454 |
| [CI run 48005450753](https://github.com/weskao/skyline-rush/actions/runs/48005450753/job/147270513159) | SOFTWARE-WEBGL-CI | `60100534` | 149,977 | 21,512 | 128,465 | 486 |
| Curb integration | LOCAL-CHROME SwiftShader | `99cc29ca` | 153,807 | 21,512 | 132,295 | 453 |

The 5,111 triangles above the highest observation allow for streamed content and traffic variations between
samples. The verifier regression rejects 140,001 scenery triangles while subtracting the drawn player and rival
geometry. The complete comparison and draw attribution are in [Tokyo street models](tokyo-street-models.md).

The growth between the two CI figures is the street work of 2026-12-04 to 2026-12-07: kerb and gutter, roadside
blocks and facades, pavement light spill, the two shortcut roads, the bridged rail lines.

## Where the triangles are

`scripts/draw-attribution.mjs` at the gate's view, counts only (the host was loaded, no timing taken):

```
PLAYWRIGHT_PORT=<port> ATTR_VIEWPORT=1440x900 ATTR_DPR=1 ATTR_QUALITY=medium ATTR_FRAMES=1 ATTR_SETTLE=120 \
  ATTR_OCCLUSION=1 node scripts/draw-attribution.mjs tokyo:racing
```

Car at 34.5 m, scene pass, largest sources that are not a race car:

| Source | Triangles | In draws with no sample on screen |
| --- | --- | --- |
| Pooled props (`scenery shared GPU batch`) | 14,828 | 2,292 |
| Road edges, shoulders, lane marks, ribbon (`World Tour authored scenery`) | 11,868 | 0 |
| Streets mesh (`Tokyo curbs and sidewalks`) | 9,630 | 0 |
| Shortcut roads A and B | 7,406 | 7,406 |
| Traffic fleet | about 6,930 | 216 |
| Pickups, rings, lift gas cores | 10,604 | 768 |
| Kit Medium buildings | about 7,400 | 0 |
| Per-chunk instance batches, decals, lamps, vending, pylons | about 4,800 | about 750 |

`ATTR_OCCLUSION=1` wraps every draw in a WebGL2 `ANY_SAMPLES_PASSED` query, read after the frame. A draw with no
passing sample put nothing on screen. It is a lower bound: a draw with one visible triangle counts as visible.

About 11,300 scenery triangles sit in draws that reach no pixel. The excess over the budget is 22,692. Removing every
one of them leaves about 78,800, still 11,400 over.

## Options

1. **Set the budget from the measured content.** The baseline is the pre-pool figure of an older, emptier street.
   The owner approved this option on 2026-12-07. The new limit uses the integrated street geometry measured above.
2. **Stop submitting what is not on screen.** Hide each shortcut road while the car is outside its view range
   (−7,406 at the start line) and give pooled batches bounds that the frustum can reject (−2,292). Passes the gate
   only together with option 1 or 3. Not adopted alone: `performance.md` adopts a change for a measured time or
   allocation gain, and 9,700 vertex-stage triangles is below what the loaded host can resolve. Re-measure on an
   idle host.
3. **Cut Medium detail** (kerb relief, facades, edge and lane-mark cubes). A fidelity reduction; not done without
   the owner's approval.
4. **Narrow what the gate counts** (leave out pickups, rings and traffic, about 17,500). Changes the gate's meaning
   without changing the load; not done without the owner's approval.

## Staggered traffic follow-up

The first local Medium Phase 5 sample after staggering traffic (`2189ac0f`) submitted 165,213
total triangles with 22,376 attributed to the race cars, leaving 142,837 scenery triangles and
457 draw calls. This exceeded the existing 140,000 ceiling.

A fixed-input LOCAL-CHROME probe at 34.5158 m (seed 12345, 1440×900, DPR .25, Medium, same camera)
found 4,138 viaduct trim triangles submitted without passing a single WebGL depth sample.
The Medium race now draws the pavement alone when the closest part of a shortcut's world bounds
is farther than 2.5 km. It restores the full mesh in range, including during the approach, rejoin
and on the viaduct. Preview, photo mode and the other graphics tiers keep the full geometry.
Physics, route, materials and the verifier budget retain their existing values.

The final probe's scene pass submitted 159,676 triangles versus 163,862 before the change.
The distant trim accounts for 4,138 of the 4,186-triangle difference. This measures submitted
geometry. FPS, GPU time and thermal behavior need separate measurements.
The regression suite exercises the world-space distance rule when revisiting either view,
including the four graphics tiers and the Medium preview.

In the official Phase 5 scenario (1440×900 CSS, DPR .25, Medium, fixed 30 FPS preference)
the final SwiftShader run passed the browser assertions and recorded 152,339 total triangles,
22,376 race-car triangles and 464 draws. The verifier comparison is **129,963** scenery triangles
against 140,000. An earlier run of the broader LOD prototype stalled at the brightness assertion
and did not produce a record. A separate LOCAL-CHROME accelerated run of the same browser
scenario also passed its assertions, but recorded 146,851 scenery triangles, 479 draws and
33.3 ms median frame intervals. Its live camera, traffic and elapsed time were unpinned;
it is distinct from the seeded attribution frame and the software-WebGL gate.

For the Medium race, the LOCAL-CHROME deterministic visual probe reported desktop max channel
delta 5 with no pixels above 8 (candidate repeat max 56), and mobile delta 56 across 192 pixels
above 8 (also 56 across 192 in the candidate repeat). The home probe timed out on the final
revision. The world scene regression confirms preview uses full geometry.

## Limits of the original study

- The original attribution probe measured geometry only. The desktop timing follow-up is in the linked comparison.
- Physical iPhone 16 Pro GPU time and thermal behavior remain unverified.
- The same probe on the 2026-12-03 commit: the per-source growth is read from the commit history, not measured.

## Exact-commit CI

Both runs used the 1440×900 Medium software-WebGL scenario at DPR 0.25. The game chose the camera
and advanced traffic live, so the two CI snapshots include scene variance. The fixed-pose measurements
above isolate the 4,138 triangles removed from the distant shortcut trim.

| Runtime commit | Draw calls | Total triangles | Player and rival triangles | Scenery triangles |
|---|---:|---:|---:|---:|
| `6110b36a`, before the trim change | 485 | 168,335 | 21,512 | 146,823 |
| `982ef0a5`, after the trim and vehicle updates | 485 | 161,061 | 21,512 | 139,549 |

The final run passed the 140,000-triangle gate by 451 triangles. All 35 required captures passed the
repository verifier. [Before](https://github.com/weskao/skyline-rush/actions/runs/48026103176/job/147397176675) · [After](https://github.com/weskao/skyline-rush/actions/runs/48038645953/job/147443574272)

## Blender roadside blocks (2026-12-11)

Medium, High and Ultra replace the 53 procedural roadside facades (0–3,120 m) with the `tokyo-roadside` GLB
(`src/tokyo-roadside-kit.ts`): five variants, each one `InstancedMesh` per material and LOD band, streamed in the
street chunk window. Medium draws the `_medium` nodes (134–248 triangles a block). The gate is unchanged.

Phase 5 Tokyo 1440×900 Medium, LOCAL-CHROME (Apple M4, ANGLE Metal), three runs per side, base `35e9efa0`:

| Side | Triangles | Cars | Scenery | Draws |
| --- | --- | --- | --- | --- |
| base `35e9efa0` | 148,042 / 148,730 / 148,192 | 28,034 / 27,842 / 28,034 | 120,008 / 120,888 / 120,158 | 538 / 521 / 539 |
| head (kit) | 160,124 / 160,814 / 160,238 | 28,034 | 132,090 / 132,780 / 132,204 | 556 / 552 / 535 |

About +12,000 scenery triangles and up to +18 draws: the kit pools (at most ten per tier in the camera pass, plus
their shadow and wet-road reflection draws) are a fixed cost that does not grow with the number of blocks in view,
while the procedural facades rode inside the street mesh. The median sample stays 7,800 under the 140,000 ceiling.
This counts submitted geometry only; GPU time, FPS and thermal behaviour were not measured.
