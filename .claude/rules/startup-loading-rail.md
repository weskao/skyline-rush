---
paths:
  - "src/startup.css"
  - "src/startup-screen.ts"
  - "src/startup-progress.ts"
  - "tests/startup-screen.test.js"
  - "tests/startup-progress.test.js"
  - "tests/startup-browser.spec.js"
---

# Startup loading rail only moves right

The startup rail never draws behind a value it has shown, on any device or load speed
(owner, 2026-12-14). A stage handoff may jump forward; it never rewinds.

- **The trap.** The fill runs as a Web Animation, which the browser keeps moving on the compositor
  while `main.js` evaluates. The main thread's `document.timeline` time, and so
  `getComputedStyle(fill).transform`, stays at the last rendered frame. A new animation started
  from that sample and left pending begins on a later frame, so the rail fell back by up to a tenth
  of its length after a 0.6 s busy main thread, then moved on.
- **The mechanism.** `src/startup-progress.ts` models each stage as a segment and is the only
  source of the next start value; never read the rendered transform. `advanceSegment` starts the
  handoff where the old segment is at the sampled time, and `startup-screen.ts` pins the new
  animation's `startTime` to that time. The handoff's curve stays on or above its diagonal and its
  duration is clamped so its chord outruns the old fill's fastest remaining speed; together they
  keep it ahead however late its first frame comes. Reduced motion jumps to a value no lower than
  the last ceiling. The first stage may stay pending: starting late only keeps it behind the model.
- **Changing stages.** Add or retime a stage in `STARTUP_PROGRESS` only. A new easing keeps both
  control points on or above the diagonal (`y1 >= x1`, `y2 >= x2`). Ceilings rise and stay below 1
  until the first frame completes the rail.
- **Loading highlight.** Keep the amber sweep on the fill's pseudo-element so its motion
  is independent of the fill's forward transform. Show the sweep only during loading
  with motion enabled. The slow startup browser test checks both the sweep and the fill.
- **Guards.** `tests/startup-progress.test.js` replays every handoff with first frames up to 6 s late
  and was RED on develop's handoff (0.0331 → 0.0300 with one frame of delay);
  `tests/startup-screen.test.js` checks the pinned start times.
