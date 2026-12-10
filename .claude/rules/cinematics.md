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
- Camera ownership is presentation only. Read the authoritative race clock and results; never
  advance physics, change timings, generate placements or suppress rewards. Give the live camera
  ownership back before the first racing frame. Respect VFX Off, Comfort, reduced motion and
  unsupported scenes. Keep the normal game reachable when an optional cinematic resource fails.
- Keep Skip keyboard and touch reachable from the first shot, including safe areas and folds.
  Do not request a new audio context to play it. Follow the active sound settings and unlock path.
  Skip, graphics-context loss and page changes must restore the controls and stop the cue stream.
- For the pre-race film, the frame that warms the grid still holds the countdown even
  if the draw clears readiness. Start the digit and its matching sound after the film
  hands off; restarting cannot bypass the same frame gate. Hide driving HUD and touch
  chrome during the film only; restore both when the real countdown takes over.
- Use TDD for timeline boundaries, clocks, cancellation, cleanup and shot-to-normal-camera
  handoff. Capture actual WebGL frames or recordings at desktop, phone portrait and landscape,
  tablet and emulated folds in `artifacts/cinematics/`. Treat framerate, visual match,
  simulated profiles and physical-device acceptance as separate results.
