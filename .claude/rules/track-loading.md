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
- A route that is ready in under 140 ms, the already applied route, and initial startup do not show the Home loading overlay. Startup retains its own asset checks and explicit offline downloads retain their own actionable progress and retry UI.
- Finish only on the matching first presented Home frame, or on the matching image decode for a poster-only preview. Ignore older frames. Keep the rail below 100% until readiness; a timeout releases the UI without reporting success. Preserve Reduced Motion and forced-color behavior.
- Verify quick/same-route and delayed routes, a mode-specific map, and both phone orientations. Do not add per-map overlays, per-map timers, or an arbitrary wait to make the animation visible.
