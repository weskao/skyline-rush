# TOK-BUS-01 cabin structure (owner G)

Code: `assets-src/tokyo-bus/build/cabin.py` (floor, wheel tubs, rear platform, wheelchair area, chassis),
`cabin_fittings.py` (handrail species, straps, stop buttons), `cabin_shell.py` (ceiling, lights, walls).
All of it is built in the `post` phase (true metres), so poles and rings stay round.

## Evidence

- `before.webp` / `after.webp`: `cutaway_longitudinal` at b9d61296 and after this change.
- `compare_<view>.png`: the review.py render (top or left) against the reference crop (bottom or right) for
  cutaway_longitudinal, floor_plan, cross_section_rear, middle_door, cabin_forward and cabin_back.
  References are in `../../bus-interior/`.

## Triangles (Blender count, this part only)

| Collection | Objects | Triangles | Budget |
| --- | --- | ---: | ---: |
| NEAR | cabin_floor (+ edges, plates), cabin_wheel_tubs, rear_platform (+ nosings, risers), wheelchair_area (+ plate, rail), cabin_poles (+ fittings), cabin_straps, stop_buttons (+ face), cabin_ceiling (+ vents), cabin_lights, cabin_walls (+ trim) | 3,444 | 3,500 |
| SHELL | chassis_underside | 172 | 300 |

The 26 straps take 1,300 of those triangles: 7 x 3 rings plus 4-sided hangers. To fit the budget, the first build
(3,824) dropped the 26 rail clips (the hanger already reads as the fixing), cut the rings from 8 to 7 segments
and the floor flanges from 6 to 4 sides.

## Differences fixed

1. The old cabin was a flat floor, `cabin_rails` and window panes. It now has a grey floor with yellow nosings at
   both door sills and the middle door's inner step (with tread ribs).
2. Four black wheel tubs, flat-topped as on the floor plan.
3. A rear platform at 0.84 m from z 2.30, with two 0.20 m steps, yellow nosings and metal risers.
4. Vertical poles at the seat aisle edges, and longitudinal grab rails over both aisle edges with T-joints, end
   brackets and floor flanges.
5. 13 straps per rail, in the cutaway's spacing.
6. The wheelchair bay opposite the middle door: an outlined floor plate with the access symbol, a padded grey
   backrest board on the wall, and a handrail around it on three brackets.
7. Stop buttons on the +X poles and on the walls at window pillars, the wheelchair bay and the rear.
8. A ceiling with the centre A/C duct, its grille pairs, slanted cove panels with vents, panel seams and warm
   light strips over each bay.
9. Inner wall panels below the windows, with a black kick strip, sill caps and pillar seams; a rear back panel
   and a black rear-window surround.
10. The middle door's bent pillar grab rails, front and back.
11. A dark underbody under the skirts: frame rails, cross members, a belly pan, a fuel tank (+X), two air tanks
    (−X) and a sump. It stays clear of the lift thruster ports at x ±0.79.
12. Iteration fixes after the first render:
    - The access symbol was a jumble. It is now redrawn upright for a reader in the aisle, with the wheel open at
      top right.
    - The backrest board was black; it is now grey vinyl (`bus_floor`), as in the plan and the cutaway.

## Decisions

- **Plan versus spec.** Poles and the wheelchair plate come from the floor plan, which SPEC names for them. Their
  z values between the doors are mapped linearly from the front door's rear edge (plan px 335 → z −3.12) to the
  middle door's front edge (885 → 0.88). The plan's rear section does not fit the spec lengths, so the rear poles
  use the cutaway's z values.
- **Pole and rail x.** They come from the plan's 2+2 seating, aisle 0.65 m: +X 0.22, −X −0.43.
- **Strap positions.** Ring count and z come from the cutaway, which shows one side, mirrored onto the −X rail
  (the brief asks for rails on both sides). Two rings were moved clear of poles: −1.44 → −1.32 and 3.63 → 3.40.
- **Rail and ring heights.** The rail is at 2.30 m and the ring centre at 2.10 m, a compromise between the plan's
  lean and the cutaway.
- **Floor height.** The cutaway reads as about 0.7 m, but the spec floor of 0.44 wins.
- **Cross-section poles.** The cross section draws single seats with poles at ±0.55; the plan wins.
- **Cove height.** The cove's lower edge (2.47) sits above the 2.46 m door heads, so the openings stay clear. The
  light strips then show in the upper window band, as in the turnaround reference.
- **Wheelchair position.** The plate and board sit opposite the middle door, per the plan. The cutaway draws the
  board one bay further forward.
- **Stop-button faces.** They use `bus_trim` (black), not `bus_light`, which would read as a lit lamp.
- **Copies of B's values.** `cabin_shell.PILLARS` and `REAR_WIN` are local copies of body.py's window pillars and
  rear-window aperture. They must follow if B moves them.

## Justified remaining differences

- **Cutaway platform.** The section plane cuts through the platform box. Backface culling then leaves its top
  invisible in `cutaway_longitudinal`; it renders correctly in middle_door, cabin_back and cross_section_rear.
- **Cross-section view.** review.py cuts at z 3.6, on the platform, looking forward. The reference section is taken
  further forward and shows seats on podiums, so the two frame different cuts.
- **Materials.** Floor speckle, wall colour and seat podiums come from the shared palette (owner of `bus_dims.py`) or
  belong to seats (owner F).

## Requests (outside G's files)

- Put the shared pole and seat positions (x and z) in `bus_dims.py`, so seats (F) and poles (G) cannot drift apart.
- Update the node names in `tests/tokyo-bus-model.test.js` and `src/model-manifest-tokyo-traffic.ts`:
  `cabin_rails` → `cabin_poles` and `cabin_windows` → `cabin_lights`, as SPEC lists them.
