---
paths:
  - "src/safe-seat.ts"
  - "src/road-falls.ts"
  - "src/prop-carry.ts"
  - "src/game.js"
  - "tests/safe-respawn.test.js"
---

# A reset seat is clear of danger

Owner, 2026-12-06: every vehicle reset picks a seat clear of danger.

- **The rule.** A car reset onto the road (R, the automatic reset after a moving prop's hit, gap falls, span falls)
  lands where it meets nothing: no solid prop, no hazard, and no moving prop's sweep while it settles
  (`LAND_TIME` + a frame, up to `LAND_HEIGHT` + the 1.8 m body, `src/road-falls.ts`).
- **The mechanism.** One function, one call site: `clearSeat(race, distance)` (`src/safe-seat.ts`) is applied in
  `stepRace`'s recovery branch (`src/game.js`) to every road seat, whoever chose it. It steps back to the nearest
  clear station behind the chosen one. A new reset path routes through that branch; it never sets its own seat.
- **The trap (RED, 2026-12-06).** Coast reset seats came straight from the fall/backtrack distance: "seated inside
  the block at 1972.0 m", "seated on the hazard", "the runner swept the landing car at 1972.0 m".
- **Guard:** `tests/safe-respawn.test.js` (solid prop and blocking hazard on every track, a moving
  prop's sweep) and `tests/tokyo-train-pass.test.js` (*no Tokyo reset lands in danger*, across deck positions and race
  times).
- Not covered yet: gap and span sections are not checked; a seat stepped back into a gap still relies on the
  ordinary fall and recovery.
