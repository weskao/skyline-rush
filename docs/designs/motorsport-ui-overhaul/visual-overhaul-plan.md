# Skyline Rush — Futuristic AAA Motorsport: structural redesign

Status: proposed visual specification, 2026-12-02. Owner explicitly requested Stage 08–16 and obvious visual change. Baseline before redesign: `5d2b1c3429ce114af1f9ae791f29abd80335e5c9`; preserve Stage 00–07 work. [Open the visual storyboard locally](visual-overhaul-preview.html). The HTML is doc-only, uses existing track teaser images and schematic vehicle/telemetry placeholders, and is not the running game. Numbers, controls and illustrations in it are examples, never game data. No third-party art or assets are shipped.

## Direction and alternatives

A: recolor existing layout — low risk but already insufficient. B: structural perimeter layout with real vehicle/road dominant — proposed because it gives recognizable visual differentiation while keeping current Vue/Three.js behavior. C: replace entire front end/render pipeline — rejected as unnecessary regression and performance risk. B is the planning choice, subject to visual review; no exact appearance is claimed approved.

## Shared visual contract

- Proposed palette: #08121c base, #142431 surface, #eaf4ff ink, #a9bfce secondary, #ff8248 racing primary, #6de6f4 telemetry, #ffce72 caution; verify WCAG 4.5:1 normal text and 3:1 meaningful UI/large text, including gradients over bright road. Never use color alone. Reuse existing typefaces; large stable speed digits, tabular telemetry, normal-case bilingual labels.
- Desktop 1440×900: top header 64px target, side rail ~30–34%, bottom action dock ~88px target; preserve actual vehicle width ≥55%. Short landscape: 44px minimum controls with compact rails, portrait: vehicle/road first, bottom compact dock. These are proposed geometry targets, not pixel-perfect mandatory copies at every breakpoint. Respect safe-area, dynamic viewport and foldable panes. No hidden required action, no duplicated interactive control, no focus traps.
- HUD: perimeter telemetry, stable speed/energy gauge, real mode-specific telemetry and labels, map remains existing implementation. Center road reserved, no fake transmission gear. Use existing data and settings. No new runtime renderer, artwork, package or feature flag. Changes default after implementation; use a single layout tree and CSS responsive rules.
- Results: state-aware hierarchy; preserve all original fields and actual rewards. Transitions use existing owned animation handles, bounded CSS opacity/transform, reduced-motion instant. No continuous effects in idle/hidden UI. No changes to physics, economy, save, access, graphics tier or quality.

## Visual blueprint and acceptance

| Surface | Proposed structural differences | Historical actual-game reference (not current HEAD) |
|---|---|---|
| Home | Left/open showcase, right race briefing, pinned bottom action dock | [desktop](../../performance/final-report/visual/d-home-coast.webp) |
| Racing | Top telemetry rail, peripheral map, dominant speed/energy cluster | [desktop](../../performance/final-report/visual/d-race-tokyo-high.webp) |
| Garage | Large 3D showroom, side catalog, pinned context action | [desktop](../../performance/final-report/visual/d-garage-ultra.webp) |
| Tracks/modes | Large selected track detail and scannable cards, fixed confirmation dock | Existing chooser in App.vue; capture exact baseline before editing |
| Results | Dominant outcome + structured metric strip, separate action dock | [desktop](../../performance/final-report/visual/d-results-coast.webp) |
| Mobile | Portrait bottom dock, landscape compact side rail and reachable driving controls | [portrait/landscape historical set](../../performance/final-report/visual/) |

Before implementing, capture actual game from baseline SHA. Stage 16 requires at least two structural differences per primary screen, verified by before/after images and bounding-box evidence; use same track, car, camera, state, quality and locale where possible. If only colors or edges changed, fail review. The owner must review the storyboard and actual comparison; don't use generated concepts or mockups as runtime screenshots.

## Implementation ownership and tests

| Stage | Existing owners (inspect before changing) | Existing focused test entry points (extend instead of duplicate) | Minimum RED/GREEN contract |
|---|---|---|---|
| 08 | src/motorsport-surfaces.css, src/style.css, existing components | tests/motorsport-surfaces-browser.spec.js, tests/motorsport-forced-colors-browser.spec.js | Tokens and control states; contrast and actual 44px targets; real selected/disabled/focus semantics. |
| 09 | src/App.vue, src/race-lobby.css, src/race-lobby-ui.ts, src/landscape-home-scale.ts | tests/lobby-polish-browser.spec.js, tests/home-shortcuts-browser.spec.js, tests/ui-overhaul-browser.spec.js | Showcase ≥55% of width at 1440×900; primary CTA distinct; real controls, no duplication. |
| 10 | src/RaceSpeedometer.vue, src/race-hud.ts, src/race-hud-modes.ts, src/style.css, src/hud-dom.ts | tests/motorsport-speedometer-browser.spec.js, tests/motorsport-charge-style-browser.spec.js, tests/motorsport-rank-browser.spec.js, tests/motorsport-hud-lifecycle.test.js | Stable KM/H, actual energy states, rank and progress, central road clearance, no redundant writes. |
| 11 | src/App.vue, src/touch-controls-ui.ts, src/input.ts, src/landscape-home-scale.ts, src/style.css | tests/input.test.js, tests/touch-controls-ui.test.js, tests/overlay-landscape-fit-browser.spec.js, tests/responsive-browser.spec.js | Real touch and keyboard; safe area, fold, handedness and rotation; no occluded controls. |
| 12 | src/GaragePanel.vue, src/garage-section-layout.css, src/garage-ui.ts, src/garage-studio-gestures.ts | tests/garage-dense-layout-browser.spec.js, tests/garage-studio-browser.spec.js, tests/garage-studio-gestures.test.js | Vehicle-first composition, owned/equipped/locked state, modal navigation and renderer reuse. |
| 13 | src/App.vue, src/track-chooser.css, src/race-select-ui.ts, src/track-pack-ui.ts, src/track-confirm-state.ts | tests/track-chooser-states-browser.spec.js, tests/track-pack-browser.spec.js, tests/mode-reselect-browser.spec.js, tests/route-map-preview-browser.spec.js | Distinct staged/applied states, download/retry/preview, keyboard and actual confirm. |
| 14 | src/RaceOverlay.vue, src/result-screen.ts, src/race-lobby.css, src/style.css | tests/result-screen.test.js, tests/result-actions-browser.spec.js, tests/wave3-demo-results-integration.test.js | Outcome hierarchy, exact score, no double settlement, primary action and other actions fit. |
| 15 | src/dialog-navigation.ts, src/hud-dom.ts, src/render-lifecycle.ts, shared CSS | tests/dialog-navigation.test.js, tests/dialog-exit-animation.test.js, tests/motorsport-lifecycle-soak-browser.spec.js | Bounded motion, reduced motion, focus/cleanup, 20 transitions without retained resource growth. |
| 16 | docs/designs/motorsport-ui-overhaul/, existing performance workflows and tests | tests/thermal-compare.test.js, tests/thermal-replay-browser.spec.js, tests/motorsport-lifecycle-soak-browser.spec.js | Same-SHA screenshots, matched before/after measurements, full CI and release review. |

Stage tasks and individual checkboxes live only in [TODO.md](TODO.md), so there is one completion source. Sequence 08 → 09/10 → 11 → 12/13 → 14 → 15 → 16. Stage 07 continues as independent acceptance work. For each task write the failing actual behavior/geometry regression first; observe failure, implement minimum shared fix, observe passing, refactor then rerun. Run `node --test tests/module-size.test.js`, focused unit/browser tests, `pnpm run typecheck`, `pnpm run build`, `make verify` and exact HEAD full CI. Do not wait on CI to start unrelated work; never report an unobserved gate as passed.

## Review risks

1. Narrow zh-TW/en text, 320px and short landscape: no clipping or overlap; preserve safe area with browser chrome and foldables.
2. Real mode/track access including coming-soon, offline, failed downloads: no invented unlocks, duplicate controls or disabled action bypass.
3. Mobile hold/pointer capture, rotation, modal back/reopen: no input loss or stranded listeners.
4. Result settlement and progression: no re-award, no fabricated data or hidden cloud state.
5. GPU/CPU and heap: no extra draw calls for DOM-only styling, no quality or physics downgrade; matched A/B, 20 visits, device evidence. Physical review is not a CI substitute.

No merge, PR, deploy or change to main/develop without explicit authorization. The original shared link remains unverified; the new owner request and current repository are the design basis. All design proposals (palette, sizing, layouts, sample readouts) may be adjusted following owner review, and must be validated against actual assets.

## Generated visual targets — Stage 08–16

[High-fidelity visual gallery](visual-overhaul-preview.html) · [original wireframe](visual-overhaul-wireframe.html) · [asset manifest](concept-art/manifest.json). Nine generated screen targets and two original overview boards are **design references**, not actual-game captures. The target is as close as reasonably achievable to the approved art direction, with a 100% visual-fidelity aspiration, not a measured or pre-certified similarity claim.

For each Stage 09–14 surface, compare the running game side by side with the corresponding concept (same orientation, state, viewport). Record visual differences in layout anchors, relative proportions, hierarchy, typography, color, component geometry, action placement and road/car clearance. Stage 08 establishes the design tokens; Stage 15 validates motion and UI consistency; Stage 16 records actual captures, remaining mismatches and owner sign-off. Any material deviation must have a documented reason (real existing gameplay, accessibility, safe areas, performance or supported device constraints); do not silently substitute a local recolor. Preserve real track names, current vehicles, existing supported modes, control semantics, live scores, real reward/access states and actual assets. Generated car/driver imagery, extra currency, gear indicators, fictional tracks and any unsupported upgrade/shop/season or reward UI are illustrative and must not introduce nonexistent functionality or misrepresent real data. Do not render full concept screens as clickable images or introduce extra 3D draw calls; implement actual components and keep TDD, exact-HEAD CI, physical-device and release gates. No existing checklist item is closed by importing artwork.
