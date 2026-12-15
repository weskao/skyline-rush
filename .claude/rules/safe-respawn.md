---
paths:
  - "src/safe-seat.ts"
  - "src/road-falls.ts"
  - "src/prop-carry.ts"
  - "src/player-contacts.js"
  - "src/game.js"
  - "src/race-recovery-frame.js"
  - "src/course-pad-recovery.ts"
  - "src/course-race-step.ts"
  - "src/neon-roof.ts"
  - "src/*layer-recovery.ts"
  - "tests/safe-respawn.test.js"
  - "tests/race-recovery.test.js"
  - "tests/*layer-recovery*.test.js"
  - "tests/shared-deck-recovery.test.js"
  - "tests/course-pad-layer-recovery.test.js"
---

# A reset stays on its driveable layer and lands clear of danger

- **All maps.** Keyboard R, the Reset button and automatic impact recovery share the same policy.
  Capture the car's actual driveable surface or route layer before the reset or impact can move
  it. From an upper deck, find a safe place on that deck; from the lower roadway, stay below.
  Use the course's collision/support data, not a height threshold or a world-origin ground snap.
  Do not conflate a separate shortcut with a layer above or below the car.
- **A safe same-layer seat first.** Verify space for the whole car and support under its wheels.
  Check the settling path and immediate release for static props, hazards, traffic, and the real
  swept path of moving objects in every relevant direction. A temporary blocker (including a train)
  is a reason to select another safe pocket on the same layer or wait under the reset cover,
  not a reason to switch layers or ignore a collision. Leave motion schedules and collision rules intact.
- **Shared recovery.** Route manual and automatic resets through the common recovery branch in
  `src/game.js`. Ordinary flat-road seats still use `clearSeat()` in `src/safe-seat.ts`; a layered
  seat must retain its validated support altitude and position through touchdown. Prefer a safe
  backtrack; a local same-layer escape may not award progress, items, points or a checkpoint.
  A flight branch’s solid launch/landing pads are separate supported intervals: never seat across
  an authored no-road gap. Preserve the verified edge and checkpoint, with no odometer gain.
- **Real falls remain real.** Driving off a deck, dropping into a gap, or exhausting the support of
  a moving section is not an on-layer reset. Use that course's validated fall/recovery checkpoint
  when the original support genuinely no longer exists; never invent support.
- **Guard.** Red/green coverage for the applicable upper and lower surfaces, both manual controls,
  actual automatic impacts, both directions of moving hazards, and the temporarily blocked case.
  Check the settled pose and first resumed frames at different simulation step rates. Reference
  implementation and regressions: `tests/tokyo-layer-recovery.test.js`, `tests/tokyo-train-pass.test.js`,
  `tests/shared-deck-recovery.test.js`, and `tests/race-recovery.test.js`. Tokyo is one example, not an exception.
