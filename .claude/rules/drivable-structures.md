---
paths:
  - "src/neon-roof.ts"
  - "src/tokyo-layout.ts"
  - "src/world-tour-tunnels.js"
  - "src/world-tour-scene.js"
  - "src/game.js"
  - "src/race-tracks.ts"
  - "src/courses/**"
  - "assets-src/**"
  - "tests/tokyo-rail-deck.test.js"
  - "tests/neon-underpass-physics.test.js"
---

# A structure over the road is drivable on top

Owner, 2026-12-05: the car must be able to fly up onto Tokyo's rail viaduct, drive on it with the normal
physics and crash into the train; every structure of this kind, existing and new, behaves the same, with
no extra height limit.

Applies to anything drawn across or over the road that a flying car can reach: a rail deck, a tunnel
roof, a bridge, a gantry wide enough to land on.

- **No extra height cap.** The only ceiling in the air is the normal flight maximum (12 m). A structure
  never clamps a car below its own top; a `tunnel` section's ceiling applies only to a car inside it.
- **Solid from every side.** Inside: the tunnel ceiling (`TUNNEL_CEILING`). The face between that ceiling
  and the top: a wall, one barrier hit, the car held at the face and still able to climb out with FLY.
  On top: a surface the car lands on with the ordinary touchdown, then drives as grounded (steering,
  drift, NITRO/BOOST, fuel regeneration, FLY take-off). An open end is a drop back to the road.
- **One table.** A drivable top is one row in `ROOFS` (`src/neon-roof.ts`): span, surface height, faces.
  `game.js` does not gain a per-track branch. The height comes from the model's data
  (`TOKYO_TRAIN.height`), never a second literal.
- **What stands on it is solid too.** Trains, rail cars and plant on the top go into `race.props`
  through `roadObstacles` with their real `bottom`/`top`, in parts under 20 m long
  (`tokyoTrainParts`), so a car on the road beneath or flying over passes and a car on the top crashes.
  Leave a drivable line past them.
- **Drawn where the physics is, on every tier.** The detailed model's drive surface matches the
  physics height (Tokyo `rail_span`: within 8.40–8.55 m unscaled across |x| ≤ 12.5 m, nothing but the
  train above it, parapets and masts outside). The fallback tier draws the same deck and the same solid
  parts (`src/world-tour-tunnels.js`); never collide with something invisible, never drive on air.
- **Drawn on its solid parts, in every frame.** A drawn train sits at the stations of `tokyoTrainParts(shift)` for
  the same race time the physics uses, never a picture slid along the deck on its own clock. Trap (2026-12-05): the
  deck train was drawn 58 m (reduced motion) to 220 m from its solid parts, so the car passed through the picture
  and crashed into empty deck. Guard: `tests/tokyo-kit.test.js` (*the deck train is drawn on its solid parts as it
  runs, in every frame and motion setting*; RED at 108.8 m, again at 6.7 m when the train began to run).
- **Something that moves on the top runs on race time, never on the car's arrival.** Owner, 2026-12-06: Tokyo's
  deck train runs up and down the deck as a pure function of `race.elapsed` (`tokyoTrainShift`,
  `src/tokyo-train-motion.ts`): same time, same place, whatever the car does, in every run. The race owns a copy of
  its props (`movingTokyoTrain`, wired in `src/race-factory.ts`) and `stepRaceWorld` moves the parts before anyone
  meets them, keeping `race.props` sorted; the shared `roadObstacles` cache is never mutated. It starts the race at
  its old parked station, keeps moving under reduced motion (it is solid), and stops short of the open end so its
  light pool stays on the deck. The kit pool, the deck light (`deck.move`) and the fallback boxes
  (`src/world-tour-motion.js`, a chunk never bakes the train) rewrite only when the shift changes. Guards:
  `tests/tokyo-train-motion.test.js` (same seed and time with the car anywhere, crash where it runs, pause and
  restart), `tests/tokyo-deck-detail.test.js`, `tests/tokyo-rail-deck.test.js` (fallback, every tier).
- **Relief on the top is flat.** Sleepers, joints and light pools are quads between the deck top and the drive
  surface (`src/tokyo-deck-detail.ts`, two draws, attached with the kit so the warm-up compiles them), never
  geometry a car could meet. Guard: `tests/tokyo-deck-detail.test.js`.
- **Authored course only unless streamed.** Endless and Elimination stream other sections over those
  metres; a row is `finiteOnly` until the stream places the structure itself.
- Not covered yet: rivals and traffic stay on the road, and a car that hits the train is put on its open (right)
  side.
- Guard: `tests/tokyo-rail-deck.test.js` (30/60/120 Hz: ceiling from inside, fascia hit, landing and
  driving at the deck height, FLY to 12 m, train crash on the deck only, the open end, no deck in
  Endless, the fallback deck and train). A new structure adds its row and its case there, RED first.
  Confirm on real WebGL frames: on the deck, at the train, under the deck, on the fallback tier.
