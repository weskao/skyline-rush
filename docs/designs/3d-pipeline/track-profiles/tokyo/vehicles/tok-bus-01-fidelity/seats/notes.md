# TOK-BUS-01 seats (owner F)

Builder: `assets-src/tokyo-bus/build/seat.py` (one parametric `seat()`, variants `standard`, `priority`, `foldup`,
`rear`, `driver_seat`). Layout: `assets-src/tokyo-bus/build/seating.py`. Evidence: `before.webp` / `after.webp` (the
`seats` review view), `compare_floor_plan.webp`, `compare_cutaway.webp`, `compare_cabin.webp` (cabin_back and
cabin_forward against the reference interior panels), `compare_seats.webp`. In each compare image the render is on
top or on the left, the reference crop below or on the right.

## Result

| Variant | Units | Places | Triangles |
| --- | --- | --- | --- |
| standard | 3 | 6 | 834 |
| priority | 3 | 6 | 810 |
| rear | 5 doubles + 1 bench | 10 + 5 | 1714 |
| foldup | 1 | 2 | 228 |
| driver_seat | 1 | 1 | 272 |
| total | 14 | 30 | 3858 (budget 4000) |

Nodes: `cabin_seats` (NEAR empty, kept for the model test and manifest) holds `seat_standard_01..03`,
`seat_priority_01..03`, `seat_rear_01..06` (06 = bench), `seat_foldup_01`, `driver_seat`. Each seat mesh has the
children `<name>_shell` (bus_trim), `_frame` (bus_rim), `_plinth` (bus_floor) and `_rail` (bus_pole) where present.
Origin on the floor the seat stands on, at the footprint centre; -Z is the way the seat faces (the fold-up faces -X,
the aisle). Upholstered meshes carry authored box UVs (`keep_uv`) for the packed 128x128 tiling weave
`bus_seat_weave` on `bus_seat`.

Clearances (measured on the built model, all child meshes included): aisle 0.566 m between armrests (0.62 m between
cushions), every seat inside CABIN_HALF_W 1.12, no left-side seat overlaps either DOORS opening, the wheelchair area
opposite the middle door holds only the folded fold-up (0.22 m deep against the wall).

## Heights

| Item | Height (m, absolute) |
| --- | --- |
| Low floor (CABIN_FLOOR) | 0.44 |
| Floor seat cushion / back top | 0.88 / 1.28 (0.44 / 0.84 over the floor, cutaway) |
| Wheel-tub top (TUB_TOP, cabin.py tubs, tyre top 0.98) | 1.07 |
| Rear platform (PLATFORM_Y, from z 2.30) | 0.84 |
| Over-tub and platform seats: plinth top / cushion | 1.07 / 1.25 |
| Bench cushion (on the platform) | 1.25 |
| Driver platform / suspension top / cushion / back top | 0.60 / 0.80 / 1.10 / about 1.52, headrest above |

## Differences fixed

- Box-pair seats (before) replaced by upholstered doubles: lofted cushion with front roll, bolsters and piping
  seams per place, reclined back with lumbar bulge, black moulded shell, grab bar, aisle armrest, pedestal leg and
  wall cantilever (cutaway, cabin panels).
- Seat fabric: green with gold motif weave instead of flat green (all references).
- Rear platform: three right doubles and two left doubles on plinths at tub-top height plus a full-width five-place
  bench against the rear wall (floor plan, rear cross-section).
- Wheelchair area: one two-place fold-up, folded against the right wall opposite the middle door, with its yellow U
  rail (floor plan, cutaway).
- Driver seat: black high back with headrest on a suspension box and rails (driver reference).
- Over-tub seat: the first right double stands on a plinth over the front tub (cutaway).
- Aisle widened from 0.526 to 0.566 m between armrests (doubles 0.80 -> 0.78 m) to meet the 0.55 m minimum.

## Decisions

- The references disagree. The cutaway is to scale (its doors and axles match the model); the floor plan is
  stylised and compressed, so it is mapped by landmarks (tubs, doors, wheelchair bay, platform step).
- Doubles on both rows (floor plan: two cushions per unit), not the 1+1 singles of the cross-section panel; the floor
  plan wins for layout.
- Right rear row: 3 doubles, not the plan's 4: four do not fit between the platform step (2.30) and the bench, and
  the to-scale cutaway shows 3.
- Left rear row: 2 doubles, both behind the rear tub's front edge: the model's tub starts at the platform step
  (2.31), so the plan's seat in front of the tub has no floor.
- Priority seats stay green (`PRIORITY_BLUE = False` in seat.py): no reference marks them differently. Priority =
  the three left-front doubles, the low floor nearest both doors.
- Driver upholstery is bus_trim (black fabric, no weave UVs); plinth bodies bus_floor, bench base bus_rim.
- The fold-up includes its own yellow U rail.

## Requests

- Cabin/poles (G): keep the tub top at or below 1.07 and the tubs inside the plinth footprints; keep poles out of the
  seat footprints (aisle edges at x +-0.31); draw no second rail at the fold-up; the bench backs onto the rear wall
  at z 4.90.
- Driver area (E): check the steering hub height against the driver cushion at 1.10.

## Open items

- No `lod` knob: LOD1 carries no seats, so nothing would use it.
- The weave motif is an abstract gold squiggle, not the references' leaf pattern (128 px budget).
