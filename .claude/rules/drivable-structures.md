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
  - "src/tokyo-rail-bridge.ts"
  - "src/tokyo-rail-line.js"
  - "src/tokyo-rail-continuation.ts"
  - "src/prop-carry.ts"
  - "tests/tokyo-rail-bridge.test.js"
  - "tests/neon-underpass-physics.test.js"
  - "src/vehicle-roof.ts"
  - "src/vehicle-contact-size.js"
  - "src/car-collisions.js"
  - "src/tokyo-traffic-vehicles.ts"
  - "tests/tokyo-bus-roof.test.js"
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
  deck train passes through. Each pass runs the whole line `TOKYO_RAIL_LINE` (the 420 m deck plus 300 m past both
  ends, where `tokyoRailLateral`/`tokyoRailSlope` curve it left, `src/tokyo-layout.ts`) at `TOKYO_TRAIN_SPEED`
  (25 m/s, 90 km/h; six cars, 143.47 m total); then the line is empty for 3–9 s. Direction and gap come from the layout seed (`race.layoutSeed`):
  `tokyoTrainState(seed, time)` / `tokyoTrainShift(seed, time)` (NaN between passes, `src/tokyo-train-motion.ts`),
  same seed and time, same place, whatever any car does. The race owns a copy of its props (`movingTokyoTrain`,
  wired in `src/race-factory.ts`) and `stepRaceWorld` moves the parts before anyone meets them, keeping
  `race.props` sorted; the shared `roadObstacles` cache is never mutated. A part follows the line's lateral and
  carries the train's signed `speed`; between passes, or off the line, it stands 10 km left (untouchable). It keeps
  moving under reduced motion (it is solid). The kit pool and the fallback boxes (`src/world-tour-motion.js`, a chunk
  never bakes the train) draw each car at its line station, lateral and yaw and nothing between passes; the deck
  light (`deck.move(shift, dir)`) is hidden between passes and its pools collapse at the deck end as the train runs
  off. All rewrite only when the shift changes.
- **A moving train hit is the shared knock, then a player crash animation, then the R reset.** The player
  enters the existing road recovery immediately after an unshielded contact with a moving `train` or `line-train`.
  `trainImpactImpulse` uses relative longitudinal and lateral speed; the 1.2 s pre-reseat phase uses gravity,
  damped momentum and roll/yaw/pitch; displacement is visual only, so no progress, pickup or control is credited.
  `requestRaceReset` and `clearSeat` retain the same R seat, fade and touchdown. Reduced motion omits the camera
  swing and body tumble. Rivals and traffic still use `carryOn` and `stepCarries` (held flush on the striking face, `impact-clearance.md`), leaving on contact loss or
  after `PROP_HIT_RESET`; shields and ghost effects keep their existing behavior. A stationary prop is not a
  moving train crash. Guard: `tests/train-impact-recovery.test.js`, RED on the missing 1.2 s/pitch/roll/impulse
  stage; `tests/tokyo-train-pass.test.js` and `tests/tokyo-rail-bridge.test.js` cover both train directions.
- **Relief on the top is flat.** Sleepers, joints and light pools are quads between the deck top and the drive
  surface (`src/tokyo-deck-detail.ts`, two draws, attached with the kit so the warm-up compiles them), never
  geometry a car could meet. Guard: `tests/tokyo-deck-detail.test.js`.
- **Authored course only unless streamed.** Endless and Elimination stream other sections over those
  metres; a row is `finiteOnly` until the stream places the structure itself.
- **Keep physical rails visible independently of the local train schedule.** The parallel viaduct draws its
  reachable run-on band at the physics height, then continues beyond both sides of the 3,000 m flight camera.
  Each transverse line continues physically left and right beyond that same range. Distant decorative rails do
  not turn into collision surfaces or lengthen the local train cycle. See `tests/tokyo-rail-continuation.test.js`.
- Rivals and traffic stay on the road (their AI never flies onto the deck), so only traffic and rivals placed
  on it meet the train.
- **A rival's hop is a scripted height, so it is held under every roof** (`rivalHopCeiling`, `src/neon-roof.ts`: tunnel
  ceilings and `under` rows, eased in before the face and out behind it). Until 2026-12-23 it had no ceiling: on the five
  maps with tunnels a rival hopped up to 8.2 m higher than fits, through the roof. A rival on a bus too tall for the
  tunnel waits at the mouth until it has dropped, as the player does. A new kind of roof adds its height there. Guard:
  `tests/rival-roof-ceiling.test.js`.
- Guard: `tests/tokyo-rail-deck.test.js` (30/60/120 Hz: ceiling from inside, fascia hit, landing and
  driving at the deck height, FLY to 12 m, train crash on the deck only, the open end, no deck in
  Endless, the fallback deck and the passing train on every tier). A new structure adds its row and its case
  there, RED first. The pass: `tests/tokyo-train-pass.test.js` (the line, the seeded schedule, knock and impact animation,
  the reset near the deck end, no reset into danger, traffic), `tests/tokyo-train-motion.test.js` (race time
  only, sorted copy, pause and restart), `tests/tokyo-deck-detail.test.js` (light both ways, off the deck,
  hidden between passes), `tests/tokyo-kit.test.js` (drawn on its parts on and off the deck).
  Confirm on real WebGL frames: on the deck, at the train, under the deck, on the fallback tier
  (`tests/tokyo-rail-deck-browser.spec.js` crashes into a forward pass, then waits for the impact animation and the reset).
- **A structure that comes from streamed data is a `race.roofs` row.** Tokyo's bridged rail lines
  (`tokyoBridgeRoofs()`, `src/tokyo-rail-bridge.ts`, set in `src/race-factory.ts`) use the same roof physics as
  `ROOFS`: `roofAt` falls back to the race's sorted rows. A row's `under` is the drawn underside less the car's
  height: a car on the road passes freely, a car rising under the deck is stopped there, and the approach face from
  `under` to the parapet top is one wall hit. The deck's open end is a drop. Only decks below the 12 m flight maximum
  get a row.
- **A row belongs to one road.** A shortcut car keeps the main road's odometer while it drives up to 160 m beside it, so
  a row without `branch` is the main road's and a deck drawn over a shortcut has its own row (`branchRoofs`: its own
  stations, heights from the shortcut's road). Until 2026-12-23 the main road's rows stopped a flying branch car in
  mid-air 11 times, and the seven decks drawn over the branches were not solid. Anything looked up by odometer compares
  the road too. Guard: `tests/tokyo-branch-bridges.test.js`. Not covered yet: a line train meets a car on the main
  road's part of its deck only.
- **A train crossing the road is a `drift` prop.** Each drivable line has one `line-train` part with fixed stations
  whose `left`/`right` follow race time (`moveTokyoLineTrains`, called from `movingTokyoTrain`'s `move`); `drift` is
  its signed lateral speed. The player impact uses that signed speed; for rivals and traffic `carryOn` holds the
  knocked car flush on the leading face, never inside it, until the carry ends (`impact-clearance.md`). A car is drawn whenever any of it is on the drawn line, so the part is
  never solid unseen. Guard: `tests/tokyo-rail-bridge.test.js` (landing, face, underside, impact and reset at
  30/60/120 Hz).

## A tall vehicle's roof is a moving drivable top

Owner, 2026-12-13 (Tokyo Afterdark): the player and rivals can rest on a Japanese bus (`tokyo-bus`) with normal
physics, never inside it. Every traffic body with a measured `height` (`VehicleBody.height`, from
`TRAFFIC_VEHICLES` in `src/tokyo-traffic-vehicles.ts`; today the bus and the taxi) is landable; a body without one
keeps the old 1.8 m contact band.

- **One module:** `src/vehicle-roof.ts`. `supportRoof` (player, after `supportNeonRoof`) lands a descending car at
  `altitude + height`, then carries it with the vehicle (its speed floors the player's `rideSpeed`, its lane change
  moves the car's `x`); `onRoof` is "grounded" for steering, drift, airtime and the drawn shadow (`world.js`).
  `stepRivalRoof` lands a rival's scripted hop on the roof and lets it fall off under gravity, never snapping to
  the road. Lookups run only while the car is in the air, and allocate once per car.
- **Height-aware contact:** `bodiesShareHeight` (`src/vehicle-contact-size.js`) is the only vertical overlap test
  for car pairs, `bumpCars` included. A car below the roof meets the bus's back face, not its inside.
- **The trap (RED, 2026-12-13):** contact used a flat `|Δaltitude| < 1.8` band and no vehicle roof could carry a
  car, so a 3.3 m bus was passed through from above: the player was drawn 1.40–1.49 m inside it, a rival's hop
  stopped at 3.2 m inside the roof and fell 3.30 m in one step.
- **Guard:** `tests/tokyo-bus-roof.test.js` (30/60/120 Hz: landing and resting, riding with the bus and its lane
  change, driving off the front under gravity, meeting the back face, rival landing and falling off).
- Not covered yet: `src/rival-driver.ts` look-ahead still uses the flat 1.8 m band, and rival AI never aims for a
  roof (it lands only when its hop comes down over one).
