# Release recheck register — Motorsport UI/UX

Owner-approved temporary development status, 2026-12-02. Code baseline: `efe15c89f58e00458130102c040953be6f65a612`. This register is **not** a pass record. The 24 provisional entries in [TODO.md](TODO.md) count only toward development completion. Their original evidence and remaining automated checks remain in the main checklist. Each entry below must have actual acceptance evidence and a reviewer/date before the provisional tag is removed. A failed automated test reopens the relevant development item immediately. No release or merge is authorized by this document.

## v0.35.0 physical-device waiver

The release owner waived physical-device testing for v0.35.0 on 2026-12-21. The waived checks count toward release acceptance. Physical-device results were not measured. This covers native phone and foldable input, rotation and sustained hardware performance. Desktop and emulated browser tests, visual review and automated performance checks still require evidence.

## Deferred visual, input and feature acceptance

- [x] **00-01 — Design reference confirmed:** On 2026-12-21 the release owner approved the [four previously supplied references](TODO.md#owner-provided-visual-references-current-conversation-2026-12-02) as the official v0.35.0 comparison baseline. The original share could not be recovered. Candidate screenshot review remains tracked in 00-02 and 07-01.
- [ ] **00-02 — Final baseline and screenshot review:** Capture the actual release-candidate game at all specified viewports, phases, locales and quality settings; record SHA, browser/device and review before/after. Historical captures are not current proof.
- [ ] **01-01 — Mode selected styling:** Compare real EN/zh-TW selection, focus, pressed and reduced-motion appearance across desktop/phone/fold; confirm full browser assertions. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **01-02 — Shared visual system:** Review actual screenshots and clickable controls, forced colors, reduced motion, locale and shared CloseButton on affected screens. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **02-01 — Speed numeral outline:** Review bright snow, dark night and EMP/Freeze on actual screenshots and physical phones; verify glyph contrast. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **02-02 — Speedometer readout:** Check stable numeral/unit and visible dial/status/sprint at speed transitions on bright/dark roads. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **02-03 — Charge and flight telemetry:** Review actual ready/charging/empty/active, altitude/fuel/charge, accessibility and tutorial feedback on all relevant quality tiers. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **02-04 — HUD hierarchy and rank:** Review road visibility, speed/rank/distance/time, solo and rival fields, saved widget preferences. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **02-05 — Adaptive minimap:** Review complete/nearby defaults, traveled orange route, rival gaps and paused full preview including fold panes and streaming maps. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **02-06 — Race event feedback:** Check actual pickups, warnings, combo, landing, Freeze/EMP and countdown/GO visibility, timing, reduced motion and audio/haptic spam. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [x] **03-01 — Portrait controls:** Physical iOS/Android portrait: safe areas, 44px targets, handedness, control separation and unobstructed road. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable. **Owner-waived for v0.35.0.**
- [x] **03-02 — Landscape and fold controls:** Physical landscape/rotation/fold: hit-test, safe-area, auto gas/nitro and custom layout retention. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable. **Owner-waived for v0.35.0.**
- [ ] **03-03 — Physical input acceptance:** iOS Safari/Chrome, Android Chrome, desktop keyboard/mouse: rotation, long press, pointer capture, Tilt, pause/resume/restart/finish. No physical pass is claimed. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **04-01 — Vehicle-led Home:** Review actual vehicle framing, camera, focus, swipe and CTA across representative devices. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **04-02 — Mode picker:** Review actual compact EN/zh-TW mode options, active/locked/preview semantics, native keyboard activation and unchanged setup. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [x] **04-03 — Track picker and cache:** On `a76d17df`, Chrome verified the English and Traditional Chinese compact cards at 320×568, 390×844 and 844×390, and the desktop cards at 1280×720 and 1440×900. Reviewed the actual compact labels, Tokyo route preview and desktop retry-state captures. The 38-case HUD and Atlas run and 33-case input and cache run covered pack transitions, offline recovery, versioned updates and cache reuse. The full browser run also passed all six `last-home-track-browser.spec.js` cases for remembered selection and startup. Evidence: `.artifacts/v0350-hud-atlas-regression/` and `.artifacts/v0350-input-and-caching/`.
- [ ] **04-04 — Home primary and secondary actions:** Review Start, Garage, Progress, Practice and Daily actions in portrait/landscape/desktop/fold, safe area and focus. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **05-01 — Garage 3D inspection:** Review real car framing, presets, orbit/pinch, manual angle retention and underlying Home suspension across devices/tier. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **05-02 — Garage customization states:** Review actual artwork/paint/effects/items, equipped/locked/owned, navigation and reduced motion; no economy change. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [x] **05-03 — Garage dialogs and equipment:** Review actual touch scroll, modal back/close/reopen, equipment/reward flow and trial expiration on physical devices. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable. **Owner-waived for v0.35.0.**
- [ ] **06-01 — Result metrics:** Review real results across race/solo variants, both locales, phones/fold/desktop and cloud/receipt states; preserve no-scroll acceptance. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **06-02 — Result animation and lifecycle:** Review reduced motion, count-up stability, receipt/settlement once, history focus and repeat results transitions. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.
- [ ] **06-03 — Result actions and Photo:** Review real Next/Continue/Retry, Choose track/Progress/Photo, cloud/receipt, PNG export and actual clicks on all layouts. Record exact commit, device/browser, viewport, locale, graphics tier, result and screenshot/log evidence as applicable.

- [ ] **07-01 — Final visual comparison and owner approval:** Confirm original reference or owner-approved substitute, review actual before/after screenshots, integrate latest develop and follow branch rules only after explicit approval and applicable gates.

## Non-deferred automated release gates

Four Stage 07 items remain unchecked in the main checklist (resource measurement, TDD evidence audit, full exact-HEAD CI and matched performance). The two Stage 00 human/reference/capture tasks and final owner review/integration are provisional with their own rechecks below. The bookkeeping item is complete. In particular, exact original shared reference retrieval and source provenance are not verified; if still unavailable at release, obtain explicit owner resolution rather than inventing reference details. Complete current real-game before/after captures, full exact-HEAD CI (unit/typecheck/build/browser/cloud/World Tour), matched before/after draw calls/triangles and CPU/GPU frame p50/p95, at least 20 repeated lifecycle transitions, physical-device thermal/power evidence, TDD evidence review, latest develop integration and owner approval according to existing rules. No unmeasured performance or release-ready claim. Keep this register visible in the root TODO until all applicable checks have real evidence.

## Reproducible 20-visit lifecycle evidence

Run `MOTORSPORT_SOAK=1 pnpm exec playwright test tests/motorsport-lifecycle-soak-browser.spec.js --workers=1` on a real Chromium browser with an idle host. The existing low-tier fixture, fixed 844x390 viewport and 60 FPS preference, two warmup visits and 20 alternating track visits exercise the actual UI and capture `render-performance-motorsport-lifecycle.json`. A seeded finish only exercises results UI/settlement, not driving performance. The test verifies no stale modal/preview/renderer ownership and stable window listener counts; inspect per-track heap and GPU resource trends separately. Repeat on the release revision and use matched A/B evidence from the existing thermal harness. This runner is opt-in to avoid adding a long synthetic soak to every software-WebGL CI job; it has not been run in the connector environment.

## Automated pre-release guard

`node scripts/check-motorsport-release.mjs` checks both dedicated Markdown checklists. It must return 0 before tagging; the release-gate script calls it automatically. Do not remove the register or delete pending items to satisfy the gate. Resolve each recheck with actual dated evidence. The check does not claim to verify the truth of manual evidence or replace full CI.

The independent Motorsport lifecycle evidence workflow runs the real 20-visit test on the dedicated branch when its test/workflow changes, and supports manual dispatch once available. Use the exact-SHA artifact; Ubuntu software rendering is not physical GPU or battery evidence. New shared surface finish requires current live visual review across both locales and all layouts; no change to manual pass criteria.

2026-12-02 lifecycle evidence: [run 46834415202](https://github.com/weskao/skyline-rush/actions/runs/46834415202), exact HEAD `b2d92f374f0abae1d434f78a2dfef5315a8c00a1`, completed 20/20 measured visits. [Raw artifact](https://github.com/weskao/skyline-rush/actions/runs/46834415202/artifacts/15583117720) verified; see TODO execution notes for counters and heap trend. Physical-device, idle-work, matched baseline and new HEAD checks remain open. The full CI on this measured revision failed the Wave 3 store reopen case; no release approval.

Historical software-WebGL matched A/B: 40/40 scenes from baseline [46692281330](https://github.com/weskao/skyline-rush/actions/runs/46692281330) and candidate [46834415076](https://github.com/weskao/skyline-rush/actions/runs/46834415076). See TODO for actual metrics, Harbor Circuit +1 draw and different-runner/unsupported GPU limitations. Dedicated `motorsport-performance.yml` collects three same-runner alternating rounds, raw scene and real-app replay diagnostics; compare exact release revision and resolve unmatched timing, physical thermal/power, idle-work and TDD/CI gates before release. No additional checklist pass claimed.

2026-12-02 follow-up performance review: Home wheel ownership is phase-scoped, landscape scale avoids equal-value root writes, final pagehide preserves cleanup after BFCache, and lifecycle soak now measures zero idle WebGL render-frame increments in settled pause on Coast and Neon and requires rendering to resume. See TODO for exact-source regression observations; full new CI and idle evidence are pending. No new gate pass claimed.

2026-12-02 audited exact-code CI and raw lifecycle/A/B artifacts; see [Stage 07 execution notes](TODO.md). HEAD 2afa4af full CI and 20/20 lifecycle visits passed, including two zero-idle-render samples; heap trend and physical GPU/thermal remain open. Older 2957bb63 same-host A/B has 17/18 unchanged draw counts, one Harbor +1 draw, and two of six actual-app replay pairs had unequal terminal workloads despite equal presented frame counts. The report matcher now explicitly rejects those timing comparisons; opt-in soak now asserts no post-warmup renderer-resource growth per track. New CI and evidence runs are required; no provisional release item was closed.

## Expanded visual overhaul (Stage 08–16)

The owner extended scope on 2026-12-02. All 36 new Stage 08–16 boxes in the dedicated TODO are open and are covered by the existing pre-release guard. Review the [storyboard](visual-overhaul-preview.html) and [design specification](visual-overhaul-plan.md). Do not use concept visuals or historical captures as proof. Stage 16 requires actual before/after screenshot and geometry evidence, exact-HEAD full CI and matched performance, device checks, plus explicit owner approval. The existing 24 provisional entries remain open in this register; no release gates are waived.

## Generated visual targets — Stage 08–16

[High-fidelity visual gallery](visual-overhaul-preview.html) · [original wireframe](visual-overhaul-wireframe.html) · [asset manifest](concept-art/manifest.json). Nine generated screen targets and two original overview boards are **design references**, not actual-game captures. The target is as close as reasonably achievable to the approved art direction, with a 100% visual-fidelity aspiration, not a measured or pre-certified similarity claim.

For each Stage 09–14 surface, compare the running game side by side with the corresponding concept (same orientation, state, viewport). Record visual differences in layout anchors, relative proportions, hierarchy, typography, color, component geometry, action placement and road/car clearance. Stage 08 establishes the design tokens; Stage 15 validates motion and UI consistency; Stage 16 records actual captures, remaining mismatches and owner sign-off. Any material deviation must have a documented reason (real existing gameplay, accessibility, safe areas, performance or supported device constraints); do not silently substitute a local recolor. Preserve real track names, current vehicles, existing supported modes, control semantics, live scores, real reward/access states and actual assets. Generated car/driver imagery, extra currency, gear indicators, fictional tracks and any unsupported upgrade/shop/season or reward UI are illustrative and must not introduce nonexistent functionality or misrepresent real data. Do not render full concept screens as clickable images or introduce extra 3D draw calls; implement actual components and keep TDD, exact-HEAD CI, physical-device and release gates. No existing checklist item is closed by importing artwork.

- [ ] **09-01 — Expanded visual target:** Desktop rail and fixed dock implemented; isolated geometry verified ≥55% open horizontal room. Real camera/car clearance and live screenshots deferred. Record exact SHA, actual screenshots, device/locale and passing applicable browser/regression evidence; reopen on failure.
- [ ] **09-02 — Expanded visual target:** Track/mode briefing, existing map, separate Start/navigation dock and real actions implemented; full interaction and visual review deferred. Record exact SHA, actual screenshots, device/locale and passing applicable browser/regression evidence; reopen on failure.
- [ ] **12-01 — Expanded visual target:** Desktop showroom grid and bounded catalog, existing mobile catalog dock retained; no new WebGL stage. Real viewport and device visual review deferred. Record exact SHA, actual screenshots, device/locale and passing applicable browser/regression evidence; reopen on failure.
- [ ] **13-01 — Expanded visual target:** Existing staged selection now has a large teaser and actual route map in a separate desktop briefing rail; selected source changes only on stage, cleared on close. Live browser and visual review deferred. Record exact SHA, actual screenshots, device/locale and passing applicable browser/regression evidence; reopen on failure.
- [ ] **13-03 — Expanded visual target:** Desktop three-column real mode cards implemented in 89efb07; existing aria-pressed, genuine rule descriptions and supported modes retained. Live layout/locale review deferred. Record exact SHA, actual screenshots, device/locale and passing applicable browser/regression evidence; reopen on failure.
- [ ] **14-01 — Expanded visual target:** Desktop prominent title, grid metrics and separate action dock implemented in 89efb07. Actual results visual review deferred. Record exact SHA, actual screenshots, device/locale and passing applicable browser/regression evidence; reopen on failure.

- [ ] **10-01 — Expanded visual target:** Desktop rank and clock compact grid, prior segment/digit reordering and existing perimeter map; actual HUD clearance and live screenshots deferred. Record actual browser/device evidence and reopen on regression.

- [ ] **14-02 — Expanded visual target:** Existing bounded 1.2s result count-up and calm final-value behavior retained. Final count references now released on completion; real outcome state gets distinct presentation. Existing entrance retained, human visual/interaction review deferred. Record actual browser/device evidence and reopen on regression.

- [ ] **13-02 — Expanded visual target:** Existing semantic status labels and download states retained; applied-vs-staged uses dashed vs solid/check shape in normal and forced colors; track pack staging now refreshes catalog once on open, only selected-size work on changed choice, cancels stale size result on close. Real interaction review deferred. Record exact HEAD browser/device evidence and reopen on regression.

- [ ] **14-03 — Expanded visual target:** Existing result primary-action ownership retained; desktop nested primary action promoted within the actual action grid without cloning controls. Mobile existing primary hierarchy and actual receipt retained. Browser/cloud review deferred. Record exact HEAD browser/device evidence and reopen on regression.

- [ ] **15-01 — Expanded visual target:** Existing shared 120/240ms tokens and native phase/dialog transitions retained; removed additional repeating Start and version pill sheen, earlier Garage/Next decoration removed; game-critical cues unchanged. Motion review deferred. Record exact HEAD browser/device evidence and reopen on regression.

- [ ] **08-02 — Expanded visual target:** Existing control owners now share secondary-control, selected, focus and status surfaces across Home, Garage, chooser and results. Existing labels and hit targets preserved; comprehensive live contrast and geometry review deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **09-03 — Expanded visual target:** Tall portrait briefing uses enlarged existing safe-area bottom dock and existing compact landscape side rail. No duplicate controls or camera movement. Actual swipe/focus and narrow/rotation verification deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **10-02 — Expanded visual target:** Original 24 speed segments now form a 140-degree cockpit arc with stable digits at desktop and tall portrait; compact linear fallback retained for short/fold/tutorial layouts. Existing altitude, shared BOOST/FLY charge and distinct NITRO meter use their original real values and labels; no fictional gear or second fuel pool. Full live/debuff review deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **10-03 — Expanded visual target:** Existing mode/Hybrid/Competitive, map, optional widgets and EMP/Freeze owners retained. Arc uses existing SVG effect path and same active prefix; excludes tutorial/fold/layout editor. Mode matrix and actual effect rendering deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **11-01 — Expanded visual target:** Existing portrait bottom and short-landscape side-rail/control layouts retained and tall portrait receives enlarged briefing, icon navigation and cockpit arc. Short landscape keeps compact readout rather than a scaled desktop arc. Full actual road clearance and control review deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **11-02 — Expanded visual target:** Existing dynamic viewport and safe-area/fold geometry remain the layout owners; enlarged tall-phone dock is bounded by dvh and excludes folds. Browser chrome, rotation, tablet and physical fold acceptance deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **11-03 — Expanded visual target:** Existing touch controls, handedness, custom positions and input event owners unchanged; new HUD remains under existing pointer-events-none telemetry. Actual multi-touch/tilt and navigation verification deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **12-02 — Expanded visual target:** Existing Garage catalog sections and authentic paint ownership/preview/equip/locked labels retained. Equipped and preview states receive distinct edge treatment; store layout remains excluded from showroom geometry. Real catalog review deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **12-03 — Expanded visual target:** Existing camera orbit/zoom/pose/lighting/stepper and equip/undo/restore owners preserved; shared camera/control selection hierarchy added and prior bounded catalog/action grid retained. Physical viewport, focus and actual interaction review deferred. Record exact HEAD actual-game/browser/device evidence; reopen on failure.

- [ ] **08-03 — Expanded visual target:** Added exact-revision opt-in real-game geometry/screenshot harness, six viewport/locale cases per revision and normalized geometry comparator; execution and 44px/forced-colors acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **08-04 — Expanded visual target:** Existing locale, reduced-motion, small viewport and forced-color regressions retained; screenshot matrix records actual locale and tier. Visual contrast and device acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **09-04 — Expanded visual target:** Desktop independent full-width action dock now aligns Start and secondary controls; existing real Home navigation tests plus capture harness retained. Full matched real-game screenshot and interaction acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **10-04 — Expanded visual target:** Existing live speed/unit, charge and mode tests plus screenshot metadata and arc geometry assertions retained. Actual road/map overlaps and physical verification deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **11-04 — Expanded visual target:** Existing 320px, rotation, fold and touch tests retained; portrait height cap restored to protect the existing car clearance. Physical taps, real browser chrome and acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **12-04 — Expanded visual target:** New capture sequence exercises real Garage, Studio and close; existing dense catalog/equip and resource lifecycle tests retained. Matched actual captures and physical acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **13-04 — Expanded visual target:** Existing 16-track cache, selection/map/keyboard tests plus live track snapshot and prior new rail assertions retained. Full matrix execution and visual review deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **14-04 — Expanded visual target:** Existing result actions/cloud/receipt tests and new result snapshot retained; final count release regression added in previous commit. Full result matrix and visual acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **15-02 — Expanded visual target:** Retained native dialog/navigation, animation gates and existing focus/reopen/close tests; updated stale continuous-animation assertions to static treatment without removing functional expectations. Full live focus and background acceptance deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [x] **15-03 — Resource lifecycle:** Reviewed 2026-12-21 on candidate `a76d17dfb5a3e27986dd6a0d7db4266911ac5203`. Chromium 159 at 844×390, DPR 0.25, Low, English passed two warmups and 20/20 alternating Coast and Neon visits. One renderer remained live and dialogs and previews closed on return. Geometries (372), textures (42), programs (164), window listeners and scheduled work remained stable on matching visits. Heap was 43.74 MB at the first sample, 44.00 MB at the last (+0.59%) and 44.78 MB at its peak. Two 12-frame pause probes submitted zero WebGL draws. The sample measures this lifecycle sequence on the hosted software renderer. [Run](https://github.com/weskao/skyline-rush/actions/runs/50673971962) · [Raw performance artifact](https://github.com/weskao/skyline-rush/actions/runs/50673971962/artifacts/17386870753).

- [ ] **15-04 — Expanded visual target:** Capture sequence now covers Home, modes, tracks, Garage, Studio, racing, pause and results; existing settings/history/Photo tests retained. Human secondary-surface review and soak deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **16-01 — Expanded visual target:** At the final SHA compare the original (`5d2b1c3`), pre-optimization redesign (`af2f1808`) and candidate across 12 surfaces, six sizes and two locales (144 snapshots per revision), plus candidate fold emulation. Preserve camera, simulation, quality and DPR metadata. Exact workflow results and physical acceptance are still open.

- [ ] **16-02 — Expanded visual target:** Normalized comparator reports meaningful changed component geometry, flags fewer than two changed desktop boxes per primary surface, rejects unmatched scene metadata; owner must review structure and screenshots. Actual evidence and approval deferred. Review exact candidate SHA and actual evidence; reopen on failure.

- [ ] **16-04 — Expanded visual target:** Physical-device, thermal/power, browser chrome/rotation and explicit owner approval remain release-only gates per owner request; no integration or release authorized. Review exact candidate SHA and actual evidence; reopen on failure.

## Draft release notes

Review these highlights for the release that includes the Motorsport changes.

- **More reliable touch controls** — A new touch on a driving control replaces the previous touch cleanly, while your other driving controls remain responsive.
- **觸控操作更穩定** — 再次按下駕駛按鈕時，新觸控會正確接手，同時保留其他按鈕的操作。
- **Retry track preparation without reloading** — If track preparation fails to start, retry after your connection recovers without refreshing the game.
- **賽道準備失敗可再次嘗試** — 賽道準備未能啟動時，網路恢復後即可重試，不必重新整理遊戲。

## Exact-candidate screenshot acceptance

- [ ] Review the six-viewport, bilingual, 12-surface matrix against the actual original and pre-optimization games and the generated concepts as appropriate. Record exact SHA, matching conditions, visual deviations and review outcome. Use [the reproducible macOS commands](visual-evidence-reproduction.md). Software WebGL and emulated touch do not replace physical iOS Safari/Chrome, Android Chrome, rotation, browser chrome and foldable checks.

## Stage 17 physical performance acceptance

- [ ] On iPhone 16 Pro (Safari and Chrome), Samsung A52 or comparable Android (Chrome), Mac mini M4 and MacBook Pro, record hardware, browser, power mode, selected quality, actual DPR and orientation. Compare three alternating matched runs of Home, Garage/Studio, track selection, racing, pause and results. Record supported GPU queries, energy and sustained thermal measurements, rotation, background recovery, touch latency and visual clearance. Attach exact build SHAs and mark unavailable sensors explicitly.
