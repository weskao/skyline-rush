# HIGH PRIORITY (P1) — Futuristic Motorsport UI/UX overhaul

Base: develop `d0341e1d1035e2668dd8d638bb7c75105bf6850a` (2026-12-02). Implementation branch: `feature/ui-ux-motorsport-overhaul`.

## Source and provenance

- Owner reference: https://chatgpt.com/share/6b0ef622-7b64-83ee-aac6-cecf21b14abd — direct retrieval failed. Exact contents, images and share-ID association remain unverified.
- Recovered earlier Skyline Rush discussion (2026-11-28 Taipei time): Futuristic Motorsport direction; prioritize speedometer/NITRO/flight telemetry, HUD hierarchy, mobile controls, driving feedback, vehicle-led Home, route previews, 3D Garage, animated results, Hybrid/Competitive HUD. This is a provisional reconstruction, not a verbatim copy of the linked conversation.
- Independently recovered and visually inspected earlier project images: `skyline-rush-home-results-preview.jpg` (desktop v0.31.0 button proposal; blue primary, dark metallic secondary), `skyline-ui-compare-landscape-home.jpg` and `skyline-ui-compare-landscape-results.jpg` (844×390 old/new comparisons), `skyline-rush-lobby-baseline.png` (compact landscape/portrait/tablet). These are historical references, not screenshots of current HEAD or authenticated images from the share. No bytes from those images have been committed.
- Current repo evidence: [performance visual captures](../../performance/final-report/visual/) (older measured revisions; refresh from current HEAD before making pixel-level decisions). The previous UI overhaul already has `src/race-lobby.css`, `src/RaceSpeedometer.vue`, `src/RaceOverlay.vue`, `src/GaragePanel.vue`, `src/HudSettings.vue` and relevant browser guards. Extend them rather than duplicate them.
- Keep the project orange/cyan identity unless the original reference explicitly establishes a different palette. Prior screenshots show multiple alternatives, not an approved replacement of the orange primary action.

## Owner-provided visual references (current conversation, 2026-12-02)

The owner directly supplied four gameplay/showroom screenshots and explicitly asked to prioritize aesthetic UI/UX and implement the preceding design proposal with TDD. These are sufficient design references for independent implementation; the older shared URL itself is still unverified. Third-party screenshots are reference only, not distributable game art.

| Reference | Observation | Application / wave |
| --- | --- | --- |
| KartRider snow race | Large speed numerals, compact nitrogen state, readable progress at edges | 02: readable speed on bright scenery, distinct Nitro and thruster, compact feedback |
| Racing Master wet urban race | Vehicle and road dominate; peripheral map and rank, uncluttered race timer | 02–03: thin HUD rails, no road obstruction, reachable touch controls |
| Racing Master straight-road test | Minimal readouts, strong contrast against bright sky and road | 02–03: stable numerals and state indicators, no invented gears for the electric vehicle |
| Racing Master showroom | Large real 3D car, peripheral selection cards, clear primary action | 04–06: vehicle-led Home/Garage, secondary actions separated from the racing CTA, clear reward/equip state |

Design decision: retain Skyline Rush orange/cyan brand and actual 3D assets; use restrained metallic dark surfaces, bright readable type, semantic accent states, deliberate spacing, no decorative full-screen effects. Preserve existing minimap scope defaults, mode settings, real values and all accessibility/reduced-motion contracts. Use actual screenshots for final acceptance, not third-party pixels or mockups.

## Scope and checklist

### 00 — Reference and baseline
- [x] Create isolated feature branch from latest develop and record immutable base SHA.
- [x] Recover prior design direction and visually inspect four supplemental historical project images; label provenance and limitations.
- [ ] Recover the exact shared conversation, its original images and any owner-approved visual details; store authorized references under this directory (not public runtime assets); add source/date/rights and map each requirement to this checklist. Do not invent missing requirements.
- [ ] Capture current real-game desktop/phone portrait/landscape, tablet and foldable baselines, including all affected screens; record device, quality, locale and commit. Audit against reference before broad redesign.

### 01 — Design system and hierarchy
- [ ] Candidate motorsport mode selection: warm edge stripe, dark metallic gradient, high-contrast text and accent icon; selected style transfers by existing aria-pressed state with no target geometry changes. Isolated Chromium fixture RED 0/5 → GREEN 5/5 (1440×900, 390×844, 320×568, 844×390, 740×320); live browser assertions added. Full verification and visual review pending.
- [ ] Audit existing typography, color/contrast, spacing, panel density, action hierarchy, primary/secondary/disabled/focus/pressed states and existing shared components. Preserve current brand unless verified reference directs otherwise.
- [ ] Apply consistent motorsport visual language through existing scoped styles and components; ensure localization and reduced-motion, no new dependency or duplicate controls. Verify real screenshots and clickability.

- [x] Improve HUD settings selected-row contrast using existing native radio/checkbox states. Isolated Chromium RED 0/4 → GREEN 4/4 (desktop, two portrait sizes, landscape), selection highlight transfers with real clicks and 44px row geometry is unchanged. Real settings browser regression extended; exact-HEAD acceptance pending.

### 02 — Racing HUD
- [x] Race-feedback geometry observers and two viewport listeners now follow race phase; Home keeps only a phase watcher, active screens share one MutationObserver and one ResizeObserver. Direct placement skips Home. Isolated exact-source observer fixture RED 0/1 → GREEN 1/1 across twenty countdown/racing/pause/results/Home cycles; full real-game road/GO placement verification pending.
- [x] Speed needle, fuel, altitude and Nitro segment transforms skip identical inline CSS values (no computed-style/layout reads, no quantization). Isolated adapter RED 0/1 → GREEN 1/1: 100 stationary updates write once; changed values remain exact and all four hot sites use the shared helper. Real-game CSSOM/frame-time validation pending.
- [ ] Candidate speed numeral legibility: scale-relative dark glyph outline painted behind existing fill, tight unit shadow, no new DOM or animation; isolated Chromium fixture RED 0/15 → GREEN 15/15 (five viewports × normal/EMP/Freeze; simulated state colors). Live speedometer CSS regression extended; real snow/night captures, actual font rendering and full CI pending. Static CSS is shared across quality tiers; no new audio cue is warranted.
- [x] Rank/leaderboard animation cancellation uses owned WAAPI handles rather than repeated getAnimations() style queries; clears bounded batches on rank/roster change and calm/pause. Isolated source guard and batch test RED 0/1 → GREEN 1/1 (100 idle cancels, two animation batches); full browser animation acceptance pending.
- [x] Stop rewriting identical flight bank/streak CSS variables; preserve fade-out, idle animation suspension and boost restart. Isolated source execution with DOM adapter: 100 steady updates per variable now write once; existing two tests and new regression GREEN 3/3 (new regression RED 0/1). Full browser and GPU acceptance pending.
- [x] Pause route preview removes the live nearby layer from finite full-route maps; streaming routes retain the local navigation viewport and remove live markers. Isolated source-executed clone preparation RED 0/2 → GREEN 2/2; full browser regression extended. Physical-device and streaming visual acceptance pending.
- [x] Circuit HUD: cache measured split/record display by race identity, nextSector, validity and locale; skip hidden Home work and release old circuit state on exit. Isolated source-extracted RED 0/1 → GREEN 1/1 (100 steady ticks, split/locale/validity/race transitions). Full engine regression added; real game performance measurement pending.
- [x] Skip hidden mode HUD formatting/scans and guard clean-trial/elimination/checkpoint attributes against redundant writes. Isolated exact-source JS extraction with DOM and locale/engine adapters RED 0/2 → GREEN 2/2 (100 steady ticks; state transitions still update; ready/tutorial hidden scans skipped). Added full-module Node regression; remote CI pending. No measured frame-time gain claimed.
- [x] Cache the rounded progress HUD bottom edge across ResizeObserver notifications; avoid duplicate root CSS variable writes (103 callbacks: 103 → 2 writes in LOCAL-NODE isolated regression, RED 0/1 → GREEN 1/1). Real responsive minimap/HUD acceptance pending; no GPU gain claimed.
- [x] Implement stable three-digit speed readout; isolated Chromium RED 0/5 → GREEN 5/5 (1440×900, 1024×768, 390×844, 320×740, 844×390; extracted typography/markup, fallback font, not live game). Unit displacement 36–96px → 0.02px. Added live browser coverage; no audio or quality-tier change for static CSS.
- [ ] Speedometer: validate real-game stable readout and improve glance readability against bright/dark road backgrounds without hiding existing speed, dial, status, Freeze/EMP or sprint feedback.
- [ ] BOOST/NITRO/FLY: audit hierarchy, ready/active/depleted states, fuel/altitude and charge count; preserve existing tier captions, accessibility and actual values.
- [ ] Hybrid/Competitive HUD: prioritize speed, race position, remaining distance, timer and road ahead; preserve saved preferences and optional widgets, avoid redundant indicators. Implementation: fix solo ↔ ranked field label when numeric rank is unchanged and reset arrow/owned animation on new race identity. Exact-source adapter RED 0/1 → GREEN 1/1; real-game browser regression added; full visual acceptance remains open.
- [ ] Adaptive minimap: verify full/nearby modes, orange traveled route, gap markers, pause preview and existing device defaults; do not reimplement already merged changes.
- [ ] Race feedback: event callouts, warnings, pickups, combo/landing, Freeze/EMP, countdown and GO; ensure the road and controls remain unobscured and avoid cue spam. Reuse existing audio/haptic system if needed.

### 03 — Mobile controls and layout
- [x] Subscribe to deviceorientation only while Tilt is enabled; repeated activation never duplicates the listener, switching modes/destroy removes it and resets steering. Exact-source isolated event fixture RED 0/1 → GREEN 1/1 (20 activation cycles, 40 valid readings, no off-mode readings); full input suite and physical iOS/Android sensor acceptance pending.
- [ ] Portrait: preserve a large playfield; separate steering, brake, BOOST, NITRO and FLY with 44px targets and safe-area clearance.
- [ ] Short landscape: compact side rails, stable controls and telemetry, no clipping or hit-test/paint mismatch; retain AUTO GAS/NITRO behavior, custom layouts and foldable panes.
- [ ] Verify real touch, rotation, long press, pointer capture, pause/resume/restart/finish on iOS Safari/Chrome and Android Chrome; keyboard and mouse on desktop.

### 04 — Home, mode and track selection
- [x] Distinguish checking and offline-unavailable asset states from downloadable maps in EN/zh-TW accessible labels; hidden unavailable actions stay disabled, while online racing remains available per existing confirm rules. Isolated exact-source label regression RED 0/1 → GREEN 1/1 covering 14 localized values; full service-worker/browser acceptance pending.
- [x] Mandatory track update gate releases its AbortController and dialog handlers on native close/cancel, settles false, and ignores progress from a closed session. Isolated exact-source gate settlement RED 0/2 → GREEN 2/2 (native close and explicit cancel); real Playwright native-close/reopen regression added, full worker acceptance pending.
- [x] Reuse identical static route SVG nodes in Home/chooser rather than clone and replace on every selection; invalidate on actual geometry or localized label changes, and skip identical hero/still image source assignments. Bounded by existing two slots (no additional cache). Isolated source-extracted RED 0/1 → GREEN 1/1 with twenty repeat selections, geometry/locale changes and clearing; browser acceptance pending.
- [x] Release discarded swipe preview canvas backing stores when replacing or clearing pages; preserve the retained outgoing frame and live WebGL canvas. Isolated source-extracted lifecycle RED 0/2 → GREEN 2/2; full swipe fixture regression added; browser/heap/GPU measurement pending.
- [ ] Vehicle-led live showcase: audit framing, focus, camera controls and race CTA prominence; avoid new per-frame work, retain real 3D scene and existing camera presets.
- [ ] Mode picker: improve hierarchy, compact labels, rules, active/locked/preview states and bilingual readability; keep all modes and selections.
- [ ] Track picker: inspect cards, route previews, download/verify/retry/ready states and actual cache progress; preserve existing shared route dialog and remembered-track startup.
- [ ] Make primary race action and secondary Garage/Progress/Practice/Daily actions clear and reachable on all screen sizes; preserve keyboard focus and safe-area/scroll rules.

### 05 — Garage and customization
- [x] Guard exit-animation completion by animation ownership, preventing a resolved promise from closing a reopened modal. Exact-source asynchronous fixture RED 0/1 → GREEN 1/1; full browser history/animation acceptance pending.
- [x] Shared native dialog close removes its history listener and clears pending-back state, while a delayed close event cannot detach a reopened session. Isolated exact-source EventTarget adapter RED 1/2 → GREEN 2/2; twenty repeated sessions and immediate reopen covered. Full browser history/exit-animation acceptance pending.
- [x] Cancel both stages of deferred Garage framing inspection on close; ignore stale callbacks across reopen, coalesce repeated requests and disconnect camera dock observer while Garage is closed. Isolated Node 22 queue RED 0/2 (missing cancellable API) → GREEN 2/2; full controller/browser acceptance pending.
- [x] Scope Studio drag/pinch/wheel/keyboard listeners to the open Studio session; abort all seven listeners on exit/close, release captured pointers, preserve orbit restoration. Isolated Node 22 EventTarget RED 0/3 (missing lifecycle API and seven idle listeners) → GREEN 3/3, including 20 repeated visits; real browser acceptance pending.
- [ ] Audit vehicle-first 3D inspection and camera presets; preserve existing car/equipment assets, all graphics tiers and unlock separation.
- [ ] Improve paint, effects and item-card hierarchy, preview, selection/equipped/locked/owned states, filters or navigation only where needed; no economy changes. Implementation: static selected-category underline (no geometry change) and reduced-motion card/CTA transitions/translation suppression. LOCAL-CHROME extracted CSS, text-only fixture RED 0/10 → GREEN 10/10 (5 viewport/nav widths × EN/zh-TW); 44px heights, no text overflow, identical geometry and selection transfer. Full icon/art/real-game review pending.
- [ ] Audit dialogs and touch scrolling, controls and reward/equip flows; keep shared close buttons, no extra render loops or unnecessary expensive effects. Implementation: Garage popstate listener is visit-scoped, leaving flag resets on close, queued page focus validates open/page. Source-contract RED 0/1 → GREEN 1/1; actual history/touch/equip acceptance pending.

### 06 — Race results and progression
- [x] Enlarge result metric labels from 8px to 10px, increase weight and tighten tracking without changing values, markup or animation. LOCAL-CHROME extracted CSS/markup RED 0/6 → GREEN 6/6 (desktop, phone portrait 390/320, short landscape 844/667 and simulated fold pane; fallback font, no live game). No horizontal overflow or extra stat rows; stat block height increases 3–6px. Rejected .07em tracking (extra row at 320px); shipped .03em. Extended live result tests; overlay-fit/actual-device acceptance pending.
- [x] Result count-up avoids rewriting identical rounded text while other numbers animate, retaining the exact final values and existing reduced-motion behavior. Isolated exact-source RED 0/1 → GREEN 1/1 (101 identical initial/final updates, 303 total writes → 3 per plateau (300 redundant writes removed)); full result tests and real-device presentation pending.
- [ ] Prioritize position, time, medal, score and personal record; retain existing data, records, localization and result variants. Implementation: solo results show the localized solo label without a meaningless competitive denominator; actual rival counts and all count-up targets preserved. Isolated exact-source adapter RED 0/1 → GREEN 1/1 for both locales; real-game layout review pending.
- [ ] Review existing animations; improve only where needed and keep reduced motion, no layout jumps, no repeated settlement.
- [ ] Clear primary Next/Continue/Retry and secondary Choose track/Progress/Photo actions; retain cloud status, receipt details and actual clickability across landscape/portrait/desktop.

### 07 — Acceptance and integration
- [ ] **Mandatory resource lifecycle gate for every wave:** measure before/after draw calls, triangles, CPU/GPU frame p50/p95 at identical camera, quality, DPR and simulation; no extra draw calls for DOM-only styling, no quality downgrade to hide costs. Reuse shared geometry/materials/textures, bounded revision-aware caches and existing rendering pipeline; dispose owned geometry/materials/textures/render targets, revoke temporary object URLs, clear canvas snapshots, timers and RAF, disconnect observers and unsubscribe event/audio subscriptions when no longer needed. Preserve shared ownership and invalidate stale async callbacks. Verify at least 20 repeated Home/Garage/chooser/pause/results transitions and route switches with stable listener counts, heap/GPU resource counts and no idle rendering or post-close work; measure physical-device power/thermal separately. Any exception requires measured justification and explicit review.
- [ ] For each behavioral change write RED, observe expected failure, implement minimum GREEN, rerun, refactor only with green; attach exact test evidence. Never check off an item solely because code was written.
- [ ] Run `pnpm test`, `pnpm run typecheck`, `pnpm run build`, relevant Playwright suites and full-regression exact-HEAD CI; check all affected race modes and phases, both locales, all graphics tiers where relevant. Continue independent work while CI runs.
- [ ] Measure frame time p50/p95 and draw calls on affected real-game scenes; preserve visual fidelity and physics; record physical-device/thermal/power limits honestly. No new full-screen effects or unnecessary per-frame DOM writes.
- [ ] Verify against original shared reference and record before/after images; owner review, merge per project branch rules only after applicable gates. No main/release change in this work.
- [ ] Mark completed entries only when their stated acceptance evidence is available; update root TODO and upcoming notes only for verified player-visible changes.

## Execution notes

Follow CLAUDE.md, scoped orientation, UI architecture, touch, phase-interaction, performance and CI rules plus docs/ui-change-checklist.md. Prefer existing Vue/TS and CSS, static UI shared across quality tiers, no new audio unless it serves a distinct player cue. The local execution environment currently cannot resolve github.com for git checkout and lacks pnpm; isolated checks and remote GitHub CI must be labeled accurately. The shared reference remains a source blocker for exact/full acceptance, not an excuse to stop independent improvements.
