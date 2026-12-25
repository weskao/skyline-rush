# TOK-BUS-01 driver area and front entry (owner E)

Source: `assets-src/tokyo-bus/build/driver.py` (POST, true metres, NEAR only).
References: `bus-interior/driver-and-front-entry.webp` (forms), `overhead-floor-plan.webp` (placement),
`longitudinal-cutaway.webp` (heights, door-jamb poles).

## Evidence

- `before.webp`: the skeleton's driver and front-entry review views (boxes).
- `after.webp`: the same two views after the rebuild.
- `compare_driver.webp`, `compare_front_entry.webp`, `compare_floor_plan.webp`, `compare_cutaway.webp`:
  render on the left, reference crop on the right.
- The after and compare renders hide the seat owner's placeholder driver seat box (render-only copy of the
  blend) so the dash is not covered. Review hides `bus_glass`, so the fare-box hopper and the guard glass do
  not show in any review view.

## Budget

NEAR triangles for owner E: 1,956 of 2,000. Rails 576, wheel 320, partition 276, dash bright parts 232,
dash panels 120. Build totals: SHELL 4,696, NEAR 2,892, FAR 96. `bounds.json` unchanged.

## Differences found and fixed

1. The skeleton was flat boxes. It now has a dash with a lip and a sloped wing, a sunk cluster with two
   dial bezels and a centre display, vents, two switch panels, pedals, a tilted bus wheel with three spokes
   and a horn pad on a column with a shroud, and three interior mirrors on stalks.
2. The cluster hood stood up into the windscreen. It is now sunk in the dash below the windscreen line.
3. A strip of wall showed between the dash top and the windscreen. The dash and the wing now rise to the
   windscreen lower edge.
4. The fare box stood on the driver platform, off the aisle. It now stands on the cabin floor between the
   guard and the gate line, as in the floor plan.
5. The yellow fare-box rail ran along the aisle face. It is now an inverted U across the rear face, which is
   the face boarding passengers see.
6. The IC reader faced the ceiling. It now stands nearly upright on the head's rear corner and faces the
   boarding queue.
7. Tall gate and rear panels hid the seat from the entry. They are now low (0.92 m and 1.00 m) with a
   stainless rail, and the corner post bends to the wall at 1.48 m.
8. Added the windscreen-panel inverted-U rail and the two door-jamb poles with the cutaway's joggle, on
   floor sleeves, plus the door sill with a yellow edge strip.

## Decisions

- The platform top stays at `DRIVER_FLOOR` (0.60). The cutaway's riser looks nearer 0.33 m, but
  bus_dims sets the height.
- The wheel hub is 0.64 m above the platform and the wheel plane is 25° from horizontal (near-flat).
- The rear-partition top rail is stainless as in the primary reference, although the plan draws it yellow.
- No ticket or change unit is drawn at the front entry, so none is built.
- Fine round parts (wheel rim, dial bezels, reader ring, rails) were trimmed in segment count to fit
  2,000 triangles: 18 rim segments, 8-sided rails, and capless hidden tube ends.

## Requests (outside owner E)

- Cabin owner: `cabin.py` still builds placeholder door-0 jamb rails and a yellow threshold for the
  front door. These overlap `front_entry_rails` and `front_entry_strip`, so drop them for door 0.
- Body owner: a named constant for the windscreen lower edge (1.29 m, a literal in `body.py`).
  `driver.py` mirrors it as `SCREEN_LO`.
- Spec: the cutaway's driver riser height and `DRIVER_FLOOR` disagree.
