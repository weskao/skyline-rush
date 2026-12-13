---
paths:
  - "src/*hud*"
  - "src/*cockpit*"
  - "src/*lobby*"
  - "src/*track-chooser*"
  - "src/*result*"
  - "src/*settings*"
  - "src/motorsport-*.css"
  - "src/RaceOverlay.vue"
  - "src/SettingsPanel.vue"
  - "tests/*layout*"
  - "tests/*motion*"
---

# Cross-device motorsport UI

- Keep one shared speedometer face and a stable left-side default anchor through
  countdown, driving and flight; keep the minimap near the upper-right toolbar.
  If the hinge, safe area or handed/custom touch controls conflict, first adjust
  size or spacing within the same side. Never move a player's saved controls
  simply to preserve a reference composition.
- Keep the same navigation meaning and visual states across breakpoints. Use an
  explicit pointer hover and touch press state, not a second mobile visual
  language. A compact settings rail can collapse inactive labels, but the active
  category's translated label must stay visible, and native hit targets and
  pinned actions must remain reachable.
- On results, give the real placement and finish time precedence over rewards.
  Reserve the raised-fist driver artwork for actual first-place results, render
  it decoratively, and reflow or shrink it before obstructing numbers or actions.
  Do not use the artwork to infer or substitute for the live outcome.
- Prefer short, event-driven feedback. Keep track selection on touch in-card
  rather than moving the whole shelf, keep selection and navigation transitions
  separate, and never replay either on a restored tab. Test success, retry and
  exit with normal and reduced motion; verify rotation, rapid selection,
  tutorial and both fold directions. A static screenshot is layout evidence,
  not motion or physical-device verification.
