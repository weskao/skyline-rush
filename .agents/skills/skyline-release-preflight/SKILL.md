---
name: skyline-release-preflight
description: Profile and test Skyline Rush before release, preserve graphics fidelity, and fix measured slowdowns and player interaction bugs with regression tests.
---

# Skyline Rush release preflight

Run this as Phase Q of the project release command (`$release` in Codex, `/release` in Claude Code).
Follow the project's regression-first workflow and record evidence in `TODO.md`.

1. **Baseline.** Record the intended release commit, latest shipped baseline, graphics tier,
   viewport, browser or device, seed and input. Measure a cold visit and warm revisit from
   navigation to playable Home, then from track selection and Start to their matching rendered
   frames. Compare request counts and transferred bytes, JS/asset load and decode, frame p50/p95,
   draws, triangles, and resource growth after repeat visits to Garage and races. Select scenarios
   affected by the release and include known heavy tracks. Use `docs/performance/README.md` for
   the existing browser, fixed-step and phone measurements. Report physical-device observations
   and browser emulation separately.
2. **Optimize and review.** Prioritize recurring stalls and wasted work measured above. Add a
   deterministic failing test for the behavior or cost, fix its shared cause, rerun the same
   workload, and inspect the diff for stale state, repeated I/O, cleanup and regressions. Fix review
   findings and retest. Keep the chosen graphics tier, delivered models/textures/effects and fixed
   60 Hz simulation; run the project's visual fidelity checks for render changes.
3. **Exercise player input on a separate branch from `develop`.** Use real clicks, taps and key
   presses in running game builds. Exercise startup and onboarding, Home shortcuts, carousel and
   track/mode selection, Garage and Settings, dialogs and browser Back, Start, driving, pause/resume,
   finish, retry and next race. Cover desktop and portrait/landscape phones. Try rapid double taps,
   alternating controls, hold/release, drag off target, touch cancellation, scrolling, resize or
   rotation, and actions during entry/exit animations or slow loads. Check one action per intent,
   final phase/route, disabled controls, focus return, stuck inputs, errors and available recovery.
   Reproduce each defect before editing, add a failing regression, fix it and repeat the sequence.
4. **Report and hand off.** Every elapsed hour during active work, report completed checks,
   measurements or defects, blockers, and the next check. Use the current conversation and the
   existing release Telegram format when applicable. At the end, give an ordered table with
   reproduction, impact, fix and verification for each defect, plus before/after metrics and
   outstanding device coverage. Run `make verify`, attach running-game evidence, and verify the
   existing `quality-gate` on the exact integrated candidate before continuing the release.

Keep fixes in Skyline Rush. Use the existing release workflow for integration, approval,
tagging and publishing. A release candidate with unresolved regressions returns to the
appropriate check before continuing.
