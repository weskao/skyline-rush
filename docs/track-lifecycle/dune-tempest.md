# Dune Tempest lifecycle record

stage: preview

- [ ] R1 Desktop and phone complete real WebGL driving (all routes) — sha:
- [x] R2 Collision, full eight-car grid (player + seven AI), recovery, result and save — sha: 57c7ce0ac1571797db935310359a2ddec852f562
- [ ] R3 p50/p95 desktop/phone at Low, Medium, High — sha:
- [ ] R4 make verify — sha:
- [x] R5 exact-HEAD full quality-gate CI — sha: a3f16a300297efe1cd7945d99a3797261131c196
- [ ] R6 User visual approval (race and Coming Soon card) — sha:

released-at:

## Evidence in progress — 2026-12-16 (Taipei)

Baseline: `57c7ce0ac1571797db935310359a2ddec852f562` on
`feature/release-dune-tempest`. R2 is checked on this exact baseline. All other evidence below is supplementary until its gate is checked.

| Gate | Evidence on the baseline | Still required |
| --- | --- | --- |
| R1 | **LOCAL-NODE, CPU only:** eight complete fork combinations cover all 14 graph edges, including the flight edge. **Software WebGL, Linux Chromium/SwiftShader:** unlocked START to results on the existing desktop and emulated phone ground-route browser cases; separately, the desktop flight test reached checkpoint 3. Reused single-process browser contexts caused two launch retries, so the combined run is not a clean three-case pass. | Real desktop and phone WebGL coverage across the full route matrix. Emulation is not a phone. |
| R2 | **Software WebGL, Linux Chromium/SwiftShader:** the unlocked real app started a full grid of eight (player plus seven AI). Scripted inputs produced contacts, fell once from the flight path, recovered to the canyon switchbacks at road height, and finished second. The results screen rendered; one history row and best key `dune-tempest@t2l1` were read from browser storage. Zero graph rejections or page errors. [Grid](evidence/dune-tempest/r2-grid.webp) · [Results](evidence/dune-tempest/r2-saved-result.webp) · [Receipt](evidence/dune-tempest/r2.json). | Verified; this is not physical-device or release approval evidence. |
| R3 | No physical frame-time samples have been collected. | p50/p95 at Low, Medium and High on both physical device classes, with device, browser, render settings and SHA. |
| R4 | The exact baseline type checks and locked production build passed. The targeted Dune, lifecycle, unlock-chain and module-size run passed 28 tests. | A successful complete `make verify`, including both browser suites. |
| R5 | [Full CI 49768845306](https://github.com/weskao/skyline-rush/actions/runs/49768845306) passed on tested SHA `a3f16a300297efe1cd7945d99a3797261131c196` at 2026-12-16 14:04 UTC. Unit, Cloud Save, both World Tour shards, all 16 browser shards and the [final quality gate](https://github.com/weskao/skyline-rush/actions/runs/49768845306/job/153479666234) passed; 35/35 mandatory software-WebGL track/viewport receipts were checked. | Verified on the tested SHA; a different final HEAD needs its own full CI. This is not R1, R3, or R4 evidence. |

Reproduction: `node --test tests/{dune-tempest-race,track-lifecycle,unlock-chain,module-size}.test.js`.
The CPU matrix uses `botRace(60, path, { second, traffic: false, rivals: false })` from
`tests/helpers/dune-tempest-race-helpers.js` for all four `PATHS` and both second forks.
The unlocked browser spec is `tests/dune-tempest-race-browser.spec.js`; rebuild first and set
`PLAYWRIGHT_PORT=5196` and `DUNE_CAPTURE_DIR=artifacts/dune-release` to capture
`desktop-dune-finish.png` and `phone-dune-finish.png`. The paths are capture outputs, not
physical-device evidence.

## R2 software recheck — 2026-12-20 (Taipei)

Tested runtime: `c3c95236c9e13d1b1362617b4ca6003151717ebf` on `fix/skyline-software-acceptance`.
The unlocked app used Linux Chromium 158 / SwiftShader at a 1440×900 CSS viewport
(360×225 raster). The test supplied scripted controls at native 60 Hz without
changing race state or timing. The runner's first attempt crashed mid-race;
the separate retry with disk-backed browser temporary files passed.

The app showed eight racers, recorded five contacts and one flight-gap fall,
recovered to canyon switchbacks at road height without advancing checkpoint 2,
and finished second in 143.505 simulated seconds (8,611 native steps). Results
rendered and browser storage contained exactly one Dune history row and the
matching `dune-tempest@t2l1` best time. No route rejections, in-game page errors
or WebGL context losses were observed.

[Eight-racer HUD](evidence/dune-tempest/r2-c3c9523-grid.webp) ·
[Results](evidence/dune-tempest/r2-c3c9523-results.webp) ·
[Receipt](evidence/dune-tempest/r2-c3c9523.json).
This is additional R2 software evidence, not an R1/R3 device run, R4 invocation,
R5 CI result, release, or R6 approval.

R6 and the release approval remain user-owned. No catalog or Coming Soon changes were made.
