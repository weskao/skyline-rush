---
paths:
  - src/world-tour-tunnels.js
  - src/world-tour-scenery.js
  - src/race-tracks.ts
  - src/courses/**
  - src/game.js
---

# Tunnel interior: nothing crosses the walls, the ceiling is the drawn one

Owner, 2026-12-09 (Tokyo Afterdark, 850–1350 m tunnel): rail beds and trains came out of the left and right walls,
and the car could not fly above 2.8 m under a roof drawn at about 15 m. Applies to every tunnel on every map,
existing and new.

- **Nothing streamed crosses a tunnel's walls.** A rail prop planned inside any tunnel bore, plain or Hyperdrive
  (`boost-tunnel`, the same wall shell), stands behind the wall's outer face: `clearOfRoad` with
  `TOKYO_TUNNEL_SHELL` (15.7 m) in `rawSceneryPlan`, keyed by `inTokyoBore`. Owner, 2026-12-11: a Tokyo road tunnel
  has no railway inside, so the 5450–6090 m bore's rail bridges at 9–10 m went behind its walls too. That moves it and never
  deletes it, so the per-chunk prop count is unchanged. The race plan and the drawn plan (`endless=true`, which
  streams past the finish) both come from that function. A filter on only one of them leaves the drawing wrong:
  the first attempt dropped the props behind `!endless`, and they were still drawn. Never draw a line that starts or ends in a wall. If a line must run on through the bore, draw it the whole way,
  with its portals, and make the solid parts match the drawing. Do not leave a stub.
- **A tunnel's flight ceiling is its drawn clearance.** A `tunnel` section's `ceiling` (`TrackSection.ceiling`, read
  in `stepRace`) is the lowest overhead part over the road, from the kit's real geometry on every tier, including
  the lined Medium+ relief. It is capped by the 12 m flight maximum: a ceiling of 13.2 m (12 + `CAR_HEIGHT`) or more
  never stops the car. A section without `ceiling` keeps `TUNNEL_CEILING` (4 m). A low tunnel that is drawn low
  keeps 4 m, for example Tokyo's 4880–5300 m rail-deck underpass, whose top is a drivable deck
  (`drivable-structures.md`).
- **Change both together.** If you raise or lower a tunnel's roof, wall or relief, re-measure its `ceiling` in the
  same commit. If you add a tunnel to a map, the same commit sets its `ceiling` from the drawing, or explains why
  4 m is the drawn clearance.
- **Guard:** `tests/tokyo-tunnel-interior.test.js` covers three cases, each RED on the old code:
  - no rail line reaches inside the shell of any bore (Hyperdrive included), and no rail obstacle stands in one
    except the underpass's own deck train;
  - the ceiling is under every overhead part, both flat and lined;
  - the car climbs above 10 m in the bore, and the underpass still stops it at `TUNNEL_CEILING`.

  `tests/tokyo-rail-bridge.test.js` holds the line count (31, all in the open; 38 before the Hyperdrive bores).
- **Not covered yet:** plain tunnels on other maps keep the 4 m ceiling until their drawn clearance is measured.
