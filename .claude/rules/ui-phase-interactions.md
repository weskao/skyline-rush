---
paths:
  - "src/main.js"
  - "src/App.vue"
  - "src/style.css"
  - "src/input.js"
  - "src/custom-select.ts"
  - "src/history-dialog-ui.ts"
  - "tests/history-dialog-lifecycle.test.js"
  - "tests/result-actions-browser.spec.js"
  - "tests/tokyo-finish-controls-browser.spec.js"
  - "tests/*browser.spec.js"
---

# All phase-transition controls must remain operable

A race that finishes after steering, collisions, touch gestures, effects, retries or modal
interactions must still allow the user to operate **every visible enabled button**.
The finished screen, paused screen and ready screen are not exempt from input testing.

- Before changing overlay, backdrop, `z-index`, `inert`, `hidden`, `pointer-events`,
  focus handling, or pointer capture, inspect the *actual stacking order* and native
  modal top layer. CSS siblings with the same `z-index` are ordered by DOM position:
  an overlay rendered later can intercept clicks on an earlier language picker.
- Keep the global language/VFX tool row, topbar camera/restart and results controls
  above noninteractive decoration and below only intentionally blocking dialogs.
  An overlay must never intercept clicks intended for global controls.
- Stack order is results overlay 4 < `.aero-tools` 6 < `.topbar` 7 < `.perf-overlay` 8: the topbar's
  Controls/Audio dropdowns open over the tool row, so raising the tool row to or past the topbar
  covers "How to play" and the key bindings. Guards: `tests/guide-browser.spec.js`,
  `tests/device-quality-browser.spec.js` (real clicks fail on a wrong order).
- **Driving settings remain operable after FINISH.** The in-settings `#controls-button` must be enabled
  and its section must respond to actual clicks on a finished race, just as in ready/paused;
  keep driving settings inaccessible during countdown and active racing. Guard:
  `tests/controls-panels-ui.test.js` and finished desktop/phone cases in
  `tests/result-actions-browser.spec.js`.
- A restart/finish/pause must not leave a stale `<dialog open>`, inert ancestor,
  pointer capture, invisible full-screen clickable surface, or animation that traps
  interaction. Release active driving input and preserve keyboard, mouse, and touch.
- The frame loop requests its next frame **first** (`frame()` in `src/main.js`). A frame that
  throws after the finish once froze the picture and made every button look dead until a reload,
  because the next frame was only requested after the whole frame succeeded. Never move the
  request back to the end or swallow the error; guard: `tests/finish-frame-recovery-browser.spec.js`.
- A mode's track list and its record validators change together. Endless opened to every track while
  `recordModeRace` (`src/history-mode.ts`) and the cloud merges still accepted Coast only, so the
  finish threw in `phaseUI` every frame: no results screen, HUD frozen after the last collision.
  Guards: `tests/endless-highway.test.js` iterates `RACE_TRACKS` (a new track is covered
  automatically); `tests/endless-finish-browser.spec.js` checks the real results screen.
- Test a **real** browser sequence on every affected track: drive, deliberately collide
  more than once, finish, use the camera button, switch languages, select Next where
  unlocked, retry, and verify the next race starts. Repeat on desktop and phone
  portrait/landscape. Check actual clicks (not `.click()` dispatched from JS),
  `document.elementFromPoint` and `pageerror`.
- Verify via Playwright along with `pnpm test` and `pnpm run build`. For visible
  buttons, ensure user activation changes state, not merely that the element is present.
  Collect real screenshots of the finished UI and identify any browser/device not tested.

Scope: all routes, including Tokyo (東京夜行) and Sky Spiral. Do not fix a blocked
control by disabling the overlay entirely, suppressing errors, or bypassing
event propagation without proving the cause.

- The pause overlay focuses Continue, and a finished overlay focuses its visible primary
  action from the settled result. The leave dialog explicitly focuses its opener before
  `showModal()` so both Escape and the close button return focus on touch browsers.
  Clearing driving input also releases native pointer capture and ignores queued keyboard
  repeats until a fresh press. Guards: `tests/input.test.js`,
  `tests/responsive-focus-browser.spec.js` and `tests/overlay-landscape-fit-browser.spec.js`.
- Cloud status applies to a recorded result only. Intermediate heats and missed objectives
  cannot claim a race backup, and an older acknowledgement cannot mark a newer result
  synced. The Wave 3 receipt stays keyed to the same finished race and renders without
  settling again. Guards: `tests/result-cloud-status.test.js`,
  `tests/result-cloud-browser.spec.js` and `tests/cup-heat-flow-browser.spec.js`.
- A `<dialog>`'s `close` event is a queued task that input events can overtake: Esc-Esc-Space ran the resume and
  the Space keydown first, then the settings close handler cleared the held FLY and focused the gear (Space then
  pressed it). A close handler that clears input or restores focus first checks the race has not resumed
  (`src/controls-panels-ui.ts`). Guards: `tests/controls-panels-ui.test.js`, `tests/hud-focus-browser.spec.js`.
- One held Escape dismisses at most one layer. Native Enter may activate the original focused
  control, but a repeat cannot activate a different control that gained focus during the same hold.
  Fresh presses and continuous driving/tab/arrow input remain available. Test both directions of
  focus handoff and nested Escape dismissal through trusted input in
  `tests/ui-input-handoff-browser.spec.js`.
- At 360 × 740 the result overlay must show rank, time, record, both demo credits and
  a tappable Next Track before scrolling. Compact the decorative badge and style summary
  before reducing space for controls. The portrait reward layout browser test also opens
  History, checks Escape returns focus to its results opener, and taps Next Track.

- Asynchronous asset-version checks run before restarting. Refresh the selected route and HUD only after the new race instance exists, never immediately after calling an async restart; a declined update must not change the route. Free Drive may already be in `racing` before restart, so browser tests must wait for a new race instance rather than only the unchanged phase. Guards: `tests/result-actions-browser.spec.js` and `tests/mode-acceptance-browser.spec.js`.

- History selection focus runs after Vue's nextTick: only the newest selection in the open
  session may reset scroll or focus. A delayed native close must not focus the opener of a
  reopened session; release the opener after the actual close so duplicate notifications are
  harmless. Guard: `tests/history-dialog-lifecycle.test.js`.
