---
paths:
  - "src/cinematic-*.ts"
  - "src/cinematic-*.css"
  - "src/world-cinematic-frames.ts"
  - "tests/cinematic-*.js"
  - "docs/cinematics/**"
---

# Real-time cinematic sequences

- Read [the shot boards](../../docs/cinematics/storyboards/README.md) before editing a shot.
  Store PNG keyframes under `docs/cinematics` only. They are shot direction, not a runtime asset
  or a substitute for a Three.js scene; use the existing track and vehicle hosts.
- Author camera offsets in metres relative to the actual car, and vertical FOV in degrees.
  Keep the cinematic override inside the world draw and restore position, normalized
  quaternion, projection and temporary material parameters in `finally`. Do not feed a
  cinematic pose into the gameplay camera's smoothing state.
- Keep layout ownership in the UI. Pass semantic surface state (open/closed, view, section and
  displayed car) and the normalized viewport pane into the cinematic renderer. It must not infer
  shots from where the canvas is mounted, CSS selectors, component markup or localized labels.
  Screen controls may subscribe to camera signals; diagnostic DOM attributes are outputs only.
  During opening, keep the live scene visible at any markup depth and hide surrounding UI
  without removing layout boxes. Keep the same canvas and restore controls/focus after playback.
- Camera ownership is presentation only. Read the authoritative race clock and results; never
  advance physics, change timings, generate placements or suppress rewards. Give the live camera
  ownership back before the first racing frame. Respect VFX Off, Comfort, reduced motion and
  unsupported scenes. Keep the normal game reachable when an optional cinematic resource fails.
- Garage entry from Home or Results submits the destination camera pose on the first frame.
  Cancel any unfinished Home move at entry. Inspection, catalog return and Home return keep
  their own moves. Guard: `tests/cinematic-navigation-moves.test.js` (first presented Garage frame).
- Keep Skip keyboard and touch reachable from the first shot, including safe areas and folds.
  Do not request a new audio context to play it. Follow the active sound settings and unlock path.
  Skip, graphics-context loss and page changes must restore the controls and stop the cue stream.
- For the pre-race film, the frame that warms the grid still holds the countdown even
  if the draw clears readiness. Start the digit and its matching sound after the film
  hands off; restarting cannot bypass the same frame gate. Hide driving HUD and touch
  chrome during the film only; restore both when the real countdown takes over.
- A submitted Next Track grid can still be behind the loading screen. Hold the film clock, Skip, countdown HUD and countdown cues through the cover's exit. Start the optional film from shot one after the cover hands off, then release the 3-2-1. Guards: `tests/race-prelude.test.js` (*a drawn grid under the track loader cannot release the film or the countdown*) and `tests/result-actions-browser.spec.js` (film enabled and opted out).
- A film road shot owns every car near its path. A showcase rival the film does not stage keeps its Home
  slot, a parked car, so a film route must stage it (`rivals` in `src/cinematic-locations.ts`, by grid index)
  wherever the route passes that slot. Trap (2026-12-13): the Tokyo tower approach drove through rival 1
  parked on the centre line at 3557 m. Guard: `tests/cinematic-opening-world.test.js` (*no rival drawn in a
  film road shot ever stands inside the film car*).
- The cut into the grounded Home arrival discards the previous venue's world particles and
  suppresses background lift jets only during that shot. Keep the hero's shared NITRO and drift
  effects, and restore the normal showcase on handoff or skip. Opening slides use the Garage
  Embercut ribbon and embers in trial builds, without equipping them. Locked builds keep rubber.
- Cinematic wheel changes are drawn only at the shared opening paint beats. Use the Garage
  wheel catalog, fitted spin pivots and warmed finish; restore the visible hardware on every
  draw, including failure. A missing or gated rim keeps the player's actual wheel visible.
  Do not write preview equipment, add a second timeline, or delay opening on cosmetic loads.
- Mark editorial light dips at authored camera beats, not at arbitrary DOM/UI
  changes. Sample them from the submitted live frame; they must not load another
  scene, affect stage timing, or dim the Skip control. Across a fold, keep the
  light inside the scene pane.
- A natural finish keeps its last pane-safe camera and grade behind Results.
  Changing the Results layout must not choose a different camera. The race must
  report an actual route or final-lap finish to play this film; timer and survival
  outcomes still use ordinary Results. Skip and Comfort show Results immediately
  without keeping presentation ownership.
- A winning crossing starts the confetti on entry to the finished phase, so it
  continues over Results without restarting when the buttons receive focus.
- Use TDD for timeline boundaries, clocks, cancellation, cleanup and shot-to-normal-camera
  handoff. Capture actual WebGL frames or recordings at desktop, phone portrait and landscape,
  tablet and emulated folds in `artifacts/cinematics/`. Treat framerate, visual match,
  simulated profiles and physical-device acceptance as separate results.
- Enter → opening is one dissolve: on a first visit the film starts under the opaque startup
  splash, which then fades onto its first shot; the lobby never shows between them (the old
  fade-to-Home-then-import showed Home for 17 frames, then cut). Guard:
  `tests/cinematic-opening-handoff-browser.spec.js` (*Enter dissolves the splash*).

- Keep the camera override presentation-only and restore all live state on skip and handoff.
