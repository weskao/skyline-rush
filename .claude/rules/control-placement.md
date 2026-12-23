---
paths:
  - "src/App.vue"
  - "src/*Controls*.vue"
  - "src/*Button.vue"
  - "src/*Guide*.vue"
  - "src/*Settings*.vue"
  - "src/*control*.ts"
  - "src/key-map.ts"
  - "src/locales/driving-controls-copy.ts"
  - "tests/*shortcuts*"
---

# Adding, removing or moving a game control

- Check the whole route: Home toolbar/lobby, gameplay and paused HUD, Settings → Driving
  (including bindings and layout editor), and the Practice guide opened from Home or Settings.
  Update both keyboard and touch help, including first-run quick help when the action is relevant.
  Verify what the button does in live Practice, not just what the lesson guide says.
- Keep one action and source of truth for state, availability, labels and glyph. A guide is
  explanatory, not a second implementation. Match capabilities to the equipped, visible
  model and current phase; do not show an enabled control for a loading or fallback model.
  Leaving a mode or changing the selected model must clear stale eligibility.
- Plan visual and tab order together. Reuse the existing button surface and settings layout;
  keep tap targets, focus visibility, safe areas, neighboring controls and modal focus usable
  in portrait and short landscape as well as desktop. Validate en and zh-TW without truncation.
- A control that only some cars or states add (the roof button) is checked with it present, from 320 px in English.
  Trap (2026-12-23): the Home toolbar ran past the screen edge at 320–360 px and no overflow check saw it, because the
  row clips. Measure each button against the masthead's gutter and hit-test it, as
  `tests/motorsport-portrait-masthead-browser.spec.js` (*roof control*) does.
- Check reserved and remappable keys before adding or deleting a shortcut. Normally use native
  Enter/Space on the focused button; do not consume driving keys or list a shortcut that does
  not actually work. Update help, accessibility names and state, browser tests, and any
  selector/layout contracts together. Follow [button surfaces and focus](button-focus-and-surfaces.md).
