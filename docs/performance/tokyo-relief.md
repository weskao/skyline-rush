# Tokyo Afterdark relief passes: render load

Scope: the second relief pass (`74db22bd` → `35b8b84d`: concrete PBR lining, roadside blocks, road decals) and the
third (parked deck train, roadside rail line extension, rail deck sleepers/joints/train light). Probe:
`node scripts/tokyo-relief-perf.mjs pre=<checkout> r2=<checkout> now=<checkout>` (car pinned at each station, traffic removed,
rivals held at the start, chase camera, 1280x720 DPR 1, cinematic preset, bloom 0.3). Runs are interleaved
(pre, r2, now, pre, …), a fresh page per run. Recorded 2026-12-05.

`submitMs` is the CPU time of one composed frame's submission (`composer.render`), median of 120 frames, then the
median of the three per-run medians with the three values in brackets. It is not GPU time; GPU time, power and
temperature were not measured. Triangle counts differ between runs of one side (particles and car effects are not
seeded in the real app), so a cell lists every value seen.

Environment: LOCAL-CHROME headless, 1280x720 DPR 1, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)", 3 interleaved runs per side, 120 frames per station.
Sides: pre = 74db22bd, r2 = 35b8b84d, now = c78b41c8

| Quality | Station | Metric | pre | r2 | now |
| --- | --- | --- | --- | --- | --- |
| high | 300 m | calls | 283 / 282 / 281 | 322 / 323 | 324 / 323 |
| high | 300 m | triangles | 135211 / 135987 / 133389 | 141783 / 144375 / 150477 | 151687 / 145085 / 147105 |
| high | 300 m | programs | 114 | 119 | 122 |
| high | 300 m | submitMs | 2.10 (2.10, 1.90, 2.30) | 2.30 (2.20, 3.20, 2.30) | 2.70 (2.30, 3.20, 2.70) |
| high | 3800 m | calls | 203 | 209 / 211 | 211 / 210 |
| high | 3800 m | triangles | 153922 / 162604 / 154938 | 164124 / 157688 / 159810 | 158946 / 155552 / 160294 |
| high | 3800 m | programs | 114 | 119 | 122 |
| high | 3800 m | submitMs | 2.30 (4.00, 1.90, 2.30) | 2.30 (2.10, 2.90, 2.30) | 2.40 (2.40, 2.90, 2.30) |
| high | 4950 m | calls | 412 / 413 / 411 | 453 / 454 | 458 / 457 |
| high | 4950 m | triangles | 168379 / 172449 / 168819 | 175259 / 179867 / 176925 | 183853 / 181179 / 182827 |
| high | 4950 m | programs | 114 | 119 | 122 |
| high | 4950 m | submitMs | 2.50 (3.50, 2.10, 2.50) | 2.60 (2.50, 3.60, 2.60) | 3.30 (2.30, 3.60, 3.30) |
| high | 5600 m | calls | 363 / 362 | 396 / 397 / 399 | 396 / 397 |
| high | 5600 m | triangles | 134990 / 126080 / 127640 | 137076 / 133494 / 132374 | 138746 / 144776 / 140420 |
| high | 5600 m | programs | 114 | 119 | 122 |
| high | 5600 m | submitMs | 2.50 (2.70, 2.00, 2.50) | 2.30 (2.20, 3.40, 2.30) | 2.70 (2.70, 2.30, 2.80) |
| medium | 300 m | calls | 238 | 274 / 275 | 276 / 274 / 275 |
| medium | 300 m | triangles | 68830 / 73608 / 74676 | 81244 / 78936 / 79562 | 81942 / 87084 / 80024 |
| medium | 300 m | programs | 111 | 116 | 119 |
| medium | 300 m | submitMs | 1.90 (1.90, 1.70, 2.20) | 2.20 (1.90, 2.20, 3.00) | 2.00 (1.80, 2.30, 2.00) |
| medium | 3800 m | calls | 174 / 170 | 177 / 178 / 176 | 179 / 176 / 178 |
| medium | 3800 m | triangles | 87344 / 92100 / 76498 | 79728 / 80142 / 73598 | 84510 / 82686 / 79872 |
| medium | 3800 m | programs | 111 | 116 | 119 |
| medium | 3800 m | submitMs | 1.60 (1.60, 1.80, 1.60) | 2.00 (1.70, 2.00, 2.20) | 1.70 (1.70, 2.10, 1.70) |
| medium | 4950 m | calls | 321 / 319 / 318 | 362 / 360 | 365 / 363 / 364 |
| medium | 4950 m | triangles | 98471 / 103319 / 101935 | 109781 / 104649 / 109315 | 108613 / 105377 / 106393 |
| medium | 4950 m | programs | 111 | 116 | 119 |
| medium | 4950 m | submitMs | 1.90 (1.90, 2.20, 1.90) | 2.20 (2.20, 2.00, 3.10) | 2.00 (2.00, 2.30, 2.00) |
| medium | 5600 m | calls | 286 / 283 | 319 / 317 | 319 / 318 / 320 |
| medium | 5600 m | triangles | 74985 / 78841 / 77115 | 88207 / 84363 / 85733 | 93415 / 90189 / 91501 |
| medium | 5600 m | programs | 111 | 116 | 119 |
| medium | 5600 m | submitMs | 1.80 (1.80, 1.80, 1.70) | 2.00 (2.00, 2.00, 3.10) | 1.90 (1.80, 2.40, 1.90) |

## Reading

- Second pass (`pre` → `r2`): about +40 draw calls at 300 m, +41 at 4,950 m, +35 at 5,600 m, +7 at 3,800 m on High
  (Medium the same within 3), and +5 programs. These are the road decals and roadside window draws (one per 120 m
  chunk in view) and the concrete set's material variants. `submitMs` medians moved by -0.2 to +0.4 ms on a 1.6 to
  2.5 ms base; the per-run ranges of the two sides overlap at every station.
- Third pass (`r2` → `now`): at most +4 draw calls (the two deck meshes, in view only near the deck), +3 programs,
  compiled by the hidden warm-up before GO. `submitMs` medians: High +0.1 to +0.7 ms, Medium -0.3 to -0.1 ms. The
  largest, 4,950 m High (2.60 → 3.30), has overlapping runs (2.5 / 2.6 / 3.6 against 2.3 / 3.3 / 3.6); three runs do
  not resolve a difference of that size, so it is recorded as unresolved, not as a regression or as no change.
- No station is near the 16.7 ms frame; nothing here names a bottleneck, so no draw was merged or removed.

## Adopted

- The deck train's three instanced pools were rewritten and re-uploaded on every frame to slide the train along the
  deck (`stream()` in `src/tokyo-scenery.ts`). The train is now written once with its 200 m window, on its solid
  parts. This removes a per-frame instance upload and bounding-sphere recompute; its time was below what this probe
  resolves, and it is adopted for the clipping fix (`drivable-structures.md`), not as a measured gain.

## Rejected

- Merging the per-chunk decal and roadside-window draws into fewer meshes: no measured time to win, and moving draws
  between materials changes depth ties (`performance-review.md`, "Scene and streaming").
- Dropping the decals: a close still shows them reading as intended
  (`docs/designs/3d-pipeline/track-profiles/tokyo/scene-review/relief-pass/r3-before-decal-110.webp`).

## Not run

- GPU frame time, physical phone, thermal or power.
- `scripts/final-report/visual-fidelity.mjs`: the third pass changes Tokyo's picture on purpose (train position, deck
  relief); it touches no other track's code.
