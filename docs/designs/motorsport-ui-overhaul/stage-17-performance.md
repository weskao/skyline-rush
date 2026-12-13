# Motorsport UI overhaul performance report

The original UI is `d0341e1d1035e2668dd8d638bb7c75105bf6850a`. The redesigned performance baseline is `af2f1808b1fa71f32650074a2f9d1bb147eb443d`. Stage 17 uses the same selected quality, resolution and DPR on each side of a benchmark. The lifecycle run uses Low because that is its established test configuration.

The returning-player browser benchmark splits chooser click-to-settle into input dispatch, observed native-dialog opening, the next two animation-frame callbacks and the entrance animation's start and finish. These are browser scheduling landmarks, not display presentation times. It also reports observed main-thread long tasks and completed resource entries started during the chooser interval. The overall measure includes the actual dialog animation and test observation delay; the probe leaves motion and renderer settings unchanged.

Three exploratory local pairs (1440×900, DPR 0.25, High, Coast, SwiftShader; `af2f1808` versus a frozen pre-desktop-HUD working build) had median settle of 516.3 → 832.3 ms. Native open moved from 43.3 → 47.7 ms, and entrance-finish moved from 494.0 → 804.0 ms. One candidate observation reached 12.58 seconds while other browser work overlapped. These samples localize the measured difference mainly **after** the native open, but they do not isolate a cause or supersede [the exact-branch results](TODO.md#2026-12-03--exact-branch-regression-review). Repeat serially without other browser work before recommending changes to the chooser's animation or visuals.

A subsequent serial run used the same conditions and the frozen working build with the desktop HUD. All six probes completed. Native-open median was 43.3 → 92.6 ms; settle times by pair were 958.7 → 10,872.1, 9,714.7 → 11,453.8, and 449.7 → 571.9 ms. All six recorded 16 completed requests started during the chooser interval. Candidate intervals with multi-second gaps were not explained by the reported longest main-thread task (93.4 and 108.5 ms). In both cases the queued CSS start event arrived after the animation-finish promise, so elapsed time here cannot be interpreted as a longer authored animation. The baseline itself also stalled in one pair. No hardware result or visual downgrade is justified by these software runs; keep the timing regression open and use an exact-commit trace and physical-device check to separate scheduling/compositing from application work.

## Implemented changes

| Finding | Fix | Evidence |
| --- | --- | --- |
| Hover and unrelated CSS animation completion could wake a settled paused scene | Keep the existing single renderer and render-demand controller. Invalidate on pressed-pointer movement, input, dialog changes and actual window or canvas changes. | Source regression and mounted-game render-on-demand test. The game redraws for photo orbit, export and resume. |
| Route markers and route bounds requested complete vehicle frames | Reuse the existing clamped arc-length interpolation for position-only consumers. Keep the orientation path for vehicle frames. | Deep equality for 1,500 Stormline marker inputs, projection points and boundary tests. |
| Reopening a route map encoded the same graph points into new SVG strings | Store serialized polylines in the existing graph-identity WeakMap alongside the projection. Each SVG owns its nodes and a replacement graph gets a fresh projection. | Node regression and mounted World Tour minimap tests. |
| Statically rendered Garage art registered visibility/settings observers. Paint WebPs downloaded on Home. | Use passive browser image loading for inactive Garage assets. Attach observers and media listeners only for playable artwork and disconnect on cleanup. | Home target count and paint requests reached zero. Three viewport tests decoded the original 3× rasters and checked the fallback swatch. |
| The chooser’s perpetual teaser zoom stretched source pixels and the desktop chooser reduced the remaining view | Stop the decorative zoom and constrain card art to its measured pixel budget. Keep the original files and controls. | All classic cards retain at least 3 source pixels per CSS pixel at 1440×900, 430×932 and 844×390. |
| An animated ancestor moved the fixed desktop action dock. Portrait flight telemetry overflowed. Circuit progress intruded into the leaderboard. | Use a stable grid and independent briefing scroller. Adjust the tall portrait gauge and flight spacing and separate the Circuit rows. | Mounted Home layout, briefing, zh-TW, Circuit and portrait flight checks. |

## Cache and resource ownership

The branch review used the merge base of `develop` and the feature branch. The Stage 17 diff reuses existing app-level owners.

- Keep the one shared world renderer, composer, geometry/materials and canvas. Home and Garage reparent that canvas. Fully opaque covers and settled pause already use render demand. The final non-BFCache page departure cancels the main RAF and disposes audio, scenes, GPU passes and renderer resources.
- The GLB loader joins concurrent reads by model and LOD URL. Reference-counted handles share decoded resources, bounded idle slots evict released models, and failed reads can be retried. Garage cancels unwanted loads and checks ownership before dressing a car.
- Track packs deduplicate installations by signature, prune unreferenced CacheStorage entries and re-evaluate descriptors on a quality-tier change. The chooser invalidates stale selection work. Browser cache reuses the authored WebP files.
- Studio drag handlers, sizing and frame sampling have a modal owner. Route preview closes and clears its SVG. The carousel zeroes discarded temporary canvases. A photo capture has a dialog-generation guard, and export revokes the object URL after download. Shared resources stay owned until the last live reference is released.

## Route marker CPU

Node 24.19.0 on the local Mac. Each round used 180 batches of 1,500 identical Stormline Megacity inputs, after warming both revisions. Order was before/after, after/before, before/after. Times are milliseconds per batch. These are function timings.

| Round | Before p50 | After p50 | Before p95 | After p95 | Before p99 | After p99 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.2380 | 0.0559 | 0.2661 | 0.0841 | 0.3410 | 0.1107 |
| 2 | 0.2390 | 0.0552 | 0.2823 | 0.0805 | 0.3663 | 0.1717 |
| 3 | 0.2332 | 0.0548 | 0.2615 | 0.0807 | 0.3361 | 0.1261 |

The median of the three p50 results improved by 77%.

## Browser and renderer A/B

The local Mac ran Chrome 158.0.8127.89 headless with ANGLE Metal on the Apple M4 GPU. Each round used 1440×900 CSS px, DPR 0.25, High, a 60 FPS target, the Roadster, and seed 12345. Runs alternated before/after, after/before, before/after. The startup and track chooser samples used a cold browser context and the production build. The fixed-step probes used the existing scene test page. The chase-camera replay used the mounted app and 180 fixed simulation ticks. Both sides used the same harness per measurement. The local raw scene files inherit the CI fixture’s `ci-software-webgl` label. The production browser-cost capture measured the actual ANGLE renderer. The Linux A/B workflow records its Chromium renderer independently.

| Production browser metric | Before | After |
| --- | ---: | ---: |
| Observed Home ready (ms) | 2,185.0 | 2,097.1 |
| Browser load event (ms) | 162.9 | 135.6 |
| Requests observed by Home ready | 62 | 49 |
| Paint requests by Home ready | 7 | 0 |
| Last observed asset response (ms) | 1,723.3 | 1,460.1 |
| Track chooser click to settled (ms) | 363.5 | 329.1 |
| Average / 1% low RAF FPS over 120 intervals | 60.01 / 59.52 | 60.00 / 59.52 |
| Long tasks / summed duration (ms) | 4 / 1,357 | 4 / 1,179 |
| Traced major/minor GC events / summed duration (ms) | 66 / 38.50 | 58 / 34.34 |
| Live JS heap at sample (MB) | 45.11 | 47.75 |
| CDP JavaScript listeners / DOM nodes | 759 / 5,893 | 718 / 5,893 |

Values are medians over three runs per revision. Startup and chooser timings include browser scheduling. Live heap is a snapshot taken without forced GC. The 20-visit table below checks post-GC retention separately.

| Fixed-step scene | Matched timing pairs | Terminal draws / triangles before → after | Geometries / textures / programs on both revisions | CPU submission p50 / p95 / p99 in ms before → after |
| --- | ---: | --- | --- | --- |
| Coast Home | 3/3 | 236 / 447,335 → 236 / 447,335 | 499 / 68 / 105 | 2.60 / 5.80 / 6.10 → 3.40 / 7.20 / 7.60 |
| Neon Home | 3/3 | 270 / 274,286 → 270 / 274,286 | 533 / 70 / 108 | 3.10 / 6.00 / 7.20 → 3.50 / 6.50 / 9.00 |
| Harbor Circuit Home | 3/3 | 217 / 87,055 → 217 / 87,055 | 468 / 46 / 96 | 2.30 / 3.90 / 5.20 → 2.70 / 5.50 / 5.60 |
| Coast race | 3/3 | 317 / 449,842 → 317 / 449,842 | 499 / 68 / 105 | 2.50 / 4.40 / 5.60 → 2.70 / 5.70 / 6.10 |
| Neon race | 2/3 | 358 / 292,157 → 358 / 292,157 | 533 / 70 / 108 | 3.60 / 6.45 / 8.05 → 2.85 / 7.80 / 8.75 |
| Harbor Circuit race | 0/3 | 272 / 111,141–111,181 → 272–273 / 111,121–111,485 | 468 / 46 / 96 | Timing excluded |

The 32-frame probes had 14/18 pairs with identical terminal renderer counts. One excluded Neon race pair had four additional triangles. One excluded Harbor race pair had one additional draw and 344 additional triangles. The other two Harbor pairs had equal draws and different triangles. Similar Harbor variation occurred in the earlier redesign A/B. Its cause remains unverified. The fixed-step probe runs outside the lobby and Garage UI and still showed higher CPU submission tails in several scenes. FPS rounded to 60.00 throughout. GPU collection captured one data point per 32-frame probe, which is too sparse for a p95 estimate.

| Mounted Coast race replay, four matched pairs | Before | After |
| --- | ---: | ---: |
| CPU simulation p50 / p95 / p99 (ms) | 0.20 / 0.40 / 1.00 | 0.20 / 0.40 / 0.60 |
| CPU draw submission p50 / p95 / p99 (ms) | 2.90 / 5.80 / 6.70 | 2.60 / 5.20 / 6.00 |
| GPU frame p50 / p95 (ms) | 0.58 / 1.23 | 0.61 / 1.43 |
| Average FPS | 60.00 | 60.00 |
| Geometry / textures / programs | 474 / 37 / 89 | 474 / 37 / 89 |

All six replay pairs had identical inputs and simulation snapshots, with camera positional error under 0.05 mm. Four pairs had equal terminal draws and triangles, ranging from 265 to 275 draws and 108,077 to 110,677 triangles. The other two differed by one draw and 64 triangles, so their timings were excluded. The table uses medians of per-replay percentiles. GPU timing had about six to seven samples per replay, so the increase needs a longer hardware trace. The measurements show less CPU work in the route-marker function and steadier submission in the matched app replay. They do not establish a general active-scene CPU or GPU speedup.

## Lifecycle

In three alternating mounted-game pairs at 1440×900, two mouse moves after pause had settled triggered 91 composer submissions on the redesigned baseline and zero after Stage 17 in every pair. The measurement covered 180 browser RAF callbacks and confirmed the race clock stayed frozen. The same test exercised opaque and translucent overlays, photo orbit and export, and resume.

Local Chrome 158.0.8127.89 headless WebGL, 844×390 at DPR 0.25, Low, English, two warm-ups and 20 measured visits alternating Coast and Neon. The harness cycled the actual chooser/preview, Garage/Studio, settings, pause/resume, results/restart, portrait/landscape viewport and visibility handlers. It seeded the finish to exercise result ownership. Visibility changes use an instrumented browser event. The release recheck covers physical rotation and background suspension.

| Metric | Observed values |
| --- | --- |
| World canvas and renderer | One original canvas throughout |
| Geometry, textures, shader programs | 500 / 39 / 122 on all 20 measured visits |
| Coast draw calls / triangles | 205 / 129,167 per sampled Home frame |
| Neon draw calls / triangles | 202 / 127,591 per sampled Home frame |
| Settled pause | Zero draw submissions in both 12-frame samples |
| Home window popstate / resize / fold listeners | 0 / 4 / 0 |
| CDP JavaScript listeners and DOM nodes | 856–860 listeners and 7,480–7,488 nodes |
| Reachable Resize / Mutation / Intersection observer objects | 8–9 / 31 / 29. CDP counts include disconnected instances. |
| Pending RAF / interval / timeout handles at Home | 1 / 3 / 0 |
| Post-GC heap first / last and range | 37.14 / 38.18 MB, 37.08–39.10 MB. The first-ten and last-ten medians are 37.93 and 38.12 MB. |
| Open modal, orphan preview children and page errors | Zero at completed return-to-Home checkpoints |

## Visual comparison

The capture uses the running game at 1440×900, 390×844 and 844×390, in English and Traditional Chinese. It records eight surfaces at DPR 1 for each viewport, locale and revision. The race finish is seeded and the Home car and track effects animate independently between captures. Geometry matching checks the surface, locale, selected track, mode, phase, quality, DPR and car identity. It does not assert pixel identity or time-aligned camera positions.

The 48 matched surfaces per comparison had zero missing cases. At 390×844 the speedometer arc and tick strip were 120 rather than 130 CSS px wide, leaving clearance for flight telemetry. Existing live speed, arc segments and control labels remained visible. The generated design boards are reference art. The live road, interface and game data come from the game.

Once the Visual A/B artifact is downloaded, run from the repository root:

```sh
bash scripts/motorsport-visual-sheets.sh path/to/visual-artifact
```

The script runs FFmpeg for each surface. Its sheets put original and redesign above the optimized capture and concept. Original Playwright WebM recordings remain in the corresponding revision directories.

## Verification

Local checks on the Stage 17 implementation before the concurrent develop sync passed for module size, the unit suite, TS/Vue/JS typechecking and the locked production build. The targeted browser reruns covered the previously failing Start layouts, Home shortcuts, Circuit HUD, both phone locales, both desktop briefings, track teaser and download sightlines, and portrait pickup feedback with both motion settings. The Garage and World Tour browser cases also passed in the trial build, including original artwork decode at three viewport sizes. The separate World Tour Playwright suite passed all 71 cases. Cloud Save passed all five Firestore tests and 17 browser tests. The dedicated visual and lifecycle browser commands passed locally. The [checklist](TODO.md#stage-17--comprehensive-performance-optimization) tracks exact-commit CI for the combined branch.

## Stage 00–17 status

| Stage | Checked / open |
| --- | ---: |
| 00 Reference and baseline | 4 / 0 |
| 01 Design and hierarchy | 4 / 0 |
| 02 Race HUD | 15 / 0 |
| 03 Mobile controls | 4 / 0 |
| 04 Home and track selection | 8 / 0 |
| 05 Garage | 7 / 0 |
| 06 Results | 5 / 0 |
| 07 Acceptance and integration | 2 / 4 |
| 08–15 Structural redesign | 4 / 0 each |
| 16 Visual and release gate | 3 / 1 |
| 17 Performance | 13 / 1. See the [Stage 17 checklist](TODO.md#stage-17--comprehensive-performance-optimization). |

Some Stage 00–16 checks are provisional, as marked in the dedicated TODO. Stage 07 retains its automated evidence and release gates. See the [release recheck](release-recheck.md#stage-17-physical-performance-acceptance) for mobile device, browser, hardware GPU, battery and thermal acceptance.
