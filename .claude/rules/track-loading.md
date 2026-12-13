---
paths:
  - "src/track-loading-ui.ts"
  - "src/track-loading.css"
  - "src/TrackLoadingScreen.vue"
  - "src/race-select-ui.ts"
  - "tests/track-loading*"
---

# Shared Home map loading

- Use one Home hand-off for every changed map, whether it comes from Choose track, a swipe, or a race-mode route change. Keep the same segmented rail, animation, timing and responsive layout. Source the local name, route distance and teaser from the track catalog; use the neutral background rather than borrowing another map's art.
- A Choose track confirmation of a different map raises the overlay at once (`trackLoading.cover`), before the chooser's exit animation, so the closing chooser reveals the loading screen and never Home with the old map (owner, 2026-12-10). The overlay has no fade-in: scrim, copy and rail paint on its first frame; the teaser may arrive later over the neutral base on a slow network. A cover whose route does not change is released. Guards: `tests/track-loading-browser.spec.js` (*covered at close*, first-frame opacity 1), `tests/track-loading-and-pack-icons.test.js`.
- Swipes and mode changes (nothing closes over Home): a route that is ready in under 140 ms, the already applied route, and initial startup do not show the Home loading overlay. Startup retains its own asset checks and explicit offline downloads retain their own actionable progress and retry UI.
- Finish only on the matching first presented Home frame, or on the matching image decode for a poster-only preview. Ignore older frames. Keep the rail below 100% until readiness; a timeout releases the UI without reporting success. Preserve Reduced Motion and forced-color behavior.
- Verify quick/same-route and delayed routes, a mode-specific map, and both phone orientations. Do not add per-map overlays, per-map timers, or an arbitrary wait to make the animation visible.
