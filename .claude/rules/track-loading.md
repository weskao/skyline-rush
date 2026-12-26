---
paths:
  - "src/track-loading-ui.ts"
  - "src/loading-progress.ts"
  - "src/startup-screen.ts"
  - "src/startup-track-pack.ts"
  - "src/track-loading.css"
  - "src/TrackLoadingScreen.vue"
  - "src/race-select-ui.ts"
  - "src/race-navigation-ui.ts"
  - "tests/track-loading*"
  - "tests/result-actions-browser.spec.js"
---

# Shared track loading

- Use one Home hand-off for every changed map, whether it comes from Choose track, a swipe, or a race-mode route change. Keep the same segmented rail, animation, timing and responsive layout. Source the local name, route distance and teaser from the track catalog; use the neutral background rather than borrowing another map's art.
- A Choose track confirmation of a different map raises the overlay at once (`trackLoading.cover`), before the chooser's exit animation, so the closing chooser reveals the loading screen and never Home with the old map (owner, 2026-12-10). The overlay has no fade-in: scrim, copy and rail paint on its first frame; the teaser may arrive later over the neutral base on a slow network. A cover whose route does not change is released. The open chooser hides covered Home UI (`src/track-chooser.css`); `#track-loading` stays exempt, or its exit fade ends on a blank Home that a slow track build then holds on screen (trap, 2026-12-19: a dark screen with only the header strip after Confirm track). Guards: `tests/track-loading-browser.spec.js` (*covered at close*, every exit-fade frame paints the cover, first-frame opacity 1), `tests/track-loading-and-pack-icons.test.js`.
- Swipes and mode changes (nothing closes over Home): a route that is ready in under 140 ms, the already applied route, and initial startup do not show the Home loading overlay. Startup retains its own asset checks and explicit offline downloads retain their own actionable progress and retry UI.
- Finish only on the matching first presented Home frame, or on the matching image decode for a poster-only preview. Ignore older frames. Keep the rail below 100% until readiness; a timeout releases the UI without reporting success. Preserve Reduced Motion and forced-color behavior.
- Use the shared rail controller for startup and route changes. Replacing a pending route, changing motion preference, or timing out must preserve the visible fill. When the startup pack total changes, apply it only to remaining progress. Set a successful route's fill to 100% before fading the cover. Reset a rail after its load is hidden.
- Results → Next Track raises the same opaque cover after asset preflight, before building the new race or hiding Results. Once covered, stop submitting the outgoing track. A sliding restart wipe can expose that track, and a Home preview frame cannot release a race load. Release the race cover on the matching `skyline:race-grid-frame`, with the normal scenery fallback or WebGL recovery paths. Guard: `tests/result-actions-browser.spec.js` (*NEXT covers Results before closing and waits for the new grid*).
- A race that has not presented its grid never shows the bare `#race-frame-still` (a plain gradient until its teaser decodes, with no rail). The first waiting race frame announces `skyline:frame-wait` (`src/world-frame-readiness.ts`) in the task that hides the canvas, and the cover takes over in that same task; a view that is already hidden is covered at once. Only a view still on screen gets the 140 ms grace, because a long scene-attach or shader-warmup frame can starve a timer (trap, 2026-12-16: Start showed a solid screen with no art and no rail). Guards: `tests/race-loading-browser.spec.js` (*first waiting race frame*), `tests/track-loading-and-pack-icons.test.js`.
- On narrow portrait screens, let the track teaser and loading copy occupy separate rows. Preserve safe-area padding, title wrapping and a neutral art fallback; keep the landscape composition unchanged. Do not fetch another teaser solely for this layout.
- Verify quick/same-route and delayed routes, a mode-specific map, and both phone orientations. Do not add per-map overlays, per-map timers, or an arbitrary wait to make the animation visible.

- A selected asset pack may read, download and verify two files at once. Download All retains one
  file per map; across simultaneous installs use no more than ten file operations per store.
  Share in-flight work by immutable cache key (not just URL). An aborted waiter cannot cancel the
  producer; another live pack can take over from an aborted producer. A transfer cancelled or
  failed before index publication drains its writers before cleanup and writes no readiness receipt.
  Once all verified bodies are present and index publication starts, finish committing the receipt.
  Entry still waits for service-worker acknowledgment and the matching first frame.

- Reuse `TrackLoadingScreen.vue` and the shared controller in `src/track-loading-ui.ts`. The route chooses localized data and art, not another animation. Skip fast/same-route loads and end on the matching presented frame.
