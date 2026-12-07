# Tokyo Afterdark: the Medium scenery triangle gate

Status 2026-12-07: **open**. No change that keeps Medium's picture closes the gap. The owner chose option 1 on
2026-12-07: once the street models of that day are integrated, set the budget from the measured figure. Until that
measurement is recorded here the gate stays red and the limit is unchanged.

## The gate

`scripts/verify-performance-evidence.mjs` fails a 1440×900 Medium record when `triangles − carTriangles` exceeds
`WORLD_TOUR_SOFTWARE_BASELINE.tokyo.triangles × 1.65` = 40,833 × 1.65 = 67,374 (`src/performance-evidence.ts`).
The record comes from `tests/phase5-world-tour-browser.spec.js` (cinematic preset, read about 1.7 s after GO).

| Evidence | Class | Commit | Triangles | Cars | Scenery | Draws |
| --- | --- | --- | --- | --- | --- | --- |
| Task 8e record | SOFTWARE-WEBGL-CI | 2026-12-03 | — | — | 60,937 | 507 |
| CI run 47808908616 | SOFTWARE-WEBGL-CI | `61913122` | 111,578 | 21,512 | 90,066 | 428 |
| Probe below | LOCAL-CHROME | `42d175b4` | 108,151 (scene pass) | — | — | 426 |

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
   Needs the owner's approval (a limit goes up) and should use the figure measured after the 2026-12-07 street
   models are integrated, since they add Medium triangles too.
2. **Stop submitting what is not on screen.** Hide each shortcut road while the car is outside its view range
   (−7,406 at the start line) and give pooled batches bounds that the frustum can reject (−2,292). Passes the gate
   only together with option 1 or 3. Not adopted alone: `performance.md` adopts a change for a measured time or
   allocation gain, and 9,700 vertex-stage triangles is below what the loaded host can resolve. Re-measure on an
   idle host.
3. **Cut Medium detail** (kerb relief, facades, edge and lane-mark cubes). A fidelity reduction; not done without
   the owner's approval.
4. **Narrow what the gate counts** (leave out pickups, rings and traffic, about 17,500). Changes the gate's meaning
   without changing the load; not done without the owner's approval.

## Not run

- Timing of any kind, GPU frame time, a physical phone. No physical iPhone 16 Pro run was made.
- The same probe on the 2026-12-03 commit: the per-source growth is read from the commit history, not measured.
