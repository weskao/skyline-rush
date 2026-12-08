# The scene is alive during the 3-2-1 countdown

Owner, 2026-12-07: nothing visible waits for GO. From the first frame of the countdown (and the `ready`
view that leads into it) every animation the player can see plays as it will in the race: the trains and
other moving structures in view, anything flying in the sky, water, traffic lights, flags, weather, ambient
and scenery loops, a map's own moving props. Applies to every map, existing and new, and to every new
animated element.

- **A moving thing is never gated on `race.phase === 'racing'` or on `race.elapsed > 0`** for its
  *drawing*. Gate only what must wait: car physics and input, the race clock, rival AI, pickups/rings,
  collision with the player, the timer, lap and score counters, race audio that is not scenery.
- **Time source.** A scene animation reads a clock that already runs in the countdown (render-frame time,
  or the race time plus the countdown's own elapsed seconds), never a value that is 0 until GO. Where a
  position must stay a pure function of `(layoutSeed, race.elapsed)` (Tokyo's trains, so replays, ghosts
  and the solid part agree), give the countdown a negative race time (`-countdown` rising to 0) or a
  documented pre-roll offset instead of freezing the animation; the drawn train and its solid part keep
  using the same time (`drivable-structures.md`: drawn where the physics is).
- **No jump at GO.** The hand-off from countdown to racing is continuous: no animation restarts, snaps or
  skips at the phase change, in either direction (pause during the countdown, restart, track switch).
- **Pause and reduced motion still apply.** `paused` freezes it, `prefers-reduced-motion` and the VFX
  setting keep their existing meaning. Nothing new may allocate per frame (`performance.md`).
- **Guard for each new animated element:** a test that steps the scene (or the pure time function)
  through the countdown and asserts the element has moved, plus the hand-off frame at GO.

## Known gaps when this rule was written (read from the code, not yet measured in the browser)

- `src/main.js` drains no simulation steps while counting down (`drainSteps(…, countingDown ? 0 : dt)`), so
  `race.elapsed` stays 0 until GO. Everything driven by `race.elapsed` is frozen until then, Tokyo's deck train
  and bridged line trains (`tokyoTrainState`, `tokyoLineTrainCentre`) included. They need the time-source
  change above, with their tests, before the rule holds on Tokyo.
  Apply the same time-source change and test on other maps when an animation uses race time.
- `src/world.js` already advances its own `motionDt` in the countdown; audit the other scene animations
  (sky objects, per-map props) against this rule and list what is still gated.
