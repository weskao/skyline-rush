---
paths:
  - "src/impact-clearance.ts"
  - "src/prop-carry.ts"
  - "src/road-falls.ts"
  - "src/car-collisions.js"
  - "src/player-contacts.js"
  - "src/race-rivals.js"
  - "src/game.js"
  - "tests/impact-clearance.test.js"
---

# A car pushed by an outside force never passes into a solid

Owner, 2026-12-09: a car hit by something, or driving into it, must not clip into a train, another car or
scenery. That covers the player, rivals and traffic on every track, now and future, whether the car hits or is
hit: trains (deck and crossing lines), other cars, standing props, anything that pushes a car.

- **The rule.** From the hit frame to the reset, the drawn car never overlaps a solid prop (`race.props`, at its
  height) or another car's contact box by more than 2 cm. A pushing face carries the car with it and a standing
  solid or a stopped car stops it. Nothing jumps the car through the object it hit.
- **The mechanism.**
  - Player crash animation: `RoadRecovery.slide` (`src/road-falls.ts`) is the thrown car's integrated offset and
    velocity, damped exactly so 30/60/120 Hz agree. `keepImpactClear` (`src/impact-clearance.ts`) pushes it out of
    every prop and car along the shallower axis and takes the pusher's velocity on that axis. It runs at the end
    of `stepRaceWorld`, after everything has moved, and again on the hit frame (`player-contacts.js`). It
    allocates nothing.
  - Rivals and traffic: `carryOn` (`src/prop-carry.ts`) carries a car only when the face moving into it is the one
    it touches. It holds the car flush on that face, never inside it. A car driven into a crossing train's side is
    set back out of its path. `stepCarry` re-checks other parts each step (the next carriage on a curve), and
    `stepAside` is the one way a car leaves a prop sideways: it never lands inside the next part. The
    collision grace (`cooldown`) spares a second penalty, never the bodies (`aiImpacts`).
  - A new push (a new mover, a knock, an explosion) uses these. It never writes its own pose offset or a bare
    `clearOf`.
- **The trap (RED, 2026-12-09).** The player's crash slide was drawn open-loop from the frozen hit point: 956 of
  992 deck hits and 5,845 of 6,189 crossing-line hits were drawn inside the train, up to 1.7 m. Carried traffic sat
  inside the train in every carry: 1,568 of 1,568 deck, 1,779 of 1,779 line, worst 1.7 m. After release, the old
  `clearOf` set a car beside one carriage, inside the next one on a curve.
- **Guard:** `tests/impact-clearance.test.js`:
  - Deck train: head-on, from behind and side-swiped.
  - Crossing trains: broadside and driven into the side.
  - Carried traffic on both kinds of train.
  - A throw stopped by a car or a standing prop.
  - All at 30/60/120 Hz.
  - Every case is RED on the old code. `tests/train-impact-recovery.test.js` and `tests/tokyo-train-pass.test.js`
    keep the crash's look and the carry's speed.
- Not covered yet: car-to-car shoves outside a crash (`bumpCars`, `collision-recovery.test.js`) keep their own
  separation; the drawn mesh is checked as the contact box, not the GLB silhouette.
