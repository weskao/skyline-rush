# TOK-BUS-01 fidelity: body and exterior details (owners B + C)

Scope: `build/body.py`, `build/body_trim.py` (new), `build/details.py`, `build/details_wheel.py` (new) and
helpers added to `build/bus_geom.py` (`hull_n`, `_offset`, `wrap`, `plan_corner`, `strip_profile`). References:
`assets-src/tokyo-bus/ref/{left,right,front,rear,top,threequarter}.png`.

Evidence: `before.webp` / `after.webp` (left + front elevations, Blender headless review renders),
`compare_<view>.png` (reference above or left, render below or right) for left, right, front, rear, top,
threequarter, rear_threequarter, wheel, roof. There is no rear 3/4 reference: `compare_rear_threequarter.webp`
sets the render beside the front 3/4 reference for colour and proportion only.

## Contract check

`measure()` unchanged: height 3.296, wheelRadius 0.48, length 10.0, width 2.49; `bounds.json` byte-identical
after the build. Every mesh of these owners is a closed shell with positive volume (Blender check).

## Triangles (build totals SHELL 6260, NEAR 3392, FAR 72)

| Collection | These owners | Budget |
| --- | --- | --- |
| SHELL | 4884 | 5000 |
| NEAR | 2460 | 2500 |
| FAR | 72 (`glass_far`) | 300 shared with D |

Per node: body 896, livery 416, trim 1004, bumpers 204, step_edges 24, roof_unit 276, exterior_trim 48,
mirror_l 164, mirror_r 104, mirror_lenses 36, wheels (rim + tyre) 412/412/444/444; NEAR: body_seams 348,
detail_seams 348, grille_slats 432, roof_slats 456, body_lids 84, wheel nuts 200/200/160/160, glass 72.

New nodes: SHELL `trim`, `bumpers`, `step_edges`, `mirror_l`, `mirror_r`; NEAR `body_seams`, `grille_slats`,
`roof_slats` (replaces the SHELL `roof_grilles`), `detail_seams`, `body_lids`. `wheel_*_nuts` moved from SHELL to
NEAR (still under `_spin`, as SPEC.md describes).

## Differences fixed (reference vs before)

1. Window band: one even grid of thin black frames became the reference's black band with per-bay glass,
   wide black pillars, upper/lower sashes and lower-sash mullions; left and right bay layouts measured
   separately (`body_trim.py` LEFT / RIGHT).
2. Right flank: bays re-measured from `right.png` (seven pillars, six bays, two mullions), driver window with
   its own stile and mullion.
3. Doors: glazed double leaves with outer stiles, leaf split, top and bottom rails, black header, yellow step
   edges.
4. Livery: green band moved to the reference height (0.805 to 1.235) with the front swoosh tip, the nose
   wrap under the windscreen and the rear wrap; on the left it breaks at the middle door and steps up behind it
   (bottom 0.92), on the right it runs unbroken to the rear.
5. Front: windscreen glass inset so the black lower strip and the black destination header show; split
   windscreen divider; wipers parked from the bottom centre.
6. Mirrors: rabbit-ear arms from the header forward and down to the heads; kerb under-mirror on the door side.
7. Bumpers: front and rear bumper skirts proud of the body with corner wrap.
8. Roof: A/C unit with rounded caps, louvre groups and dark beds, cap intake slots, hatch seals, side split
   lines (mapped from `top.png` proportionally onto the side-view extent z -2.17 to 1.13).
9. Rear: engine grille slats, louvre panels and access lids; rear window to reference size.
10. Wheels: deep-dish steel rims with dark hub cap and nut ring (10 front, 8 rear), tyres with shoulder,
    black arch lips and liners.
11. Body: rounded front roof edge and plan corners (`hull_n`), side seams and lids along the skirt.

## Decisions (where the images disagree, the turnaround wins)

- Front face kept vertical: `threequarter.png` suggests about 0.17 m rake, but the turnaround front and top
  views and the cabin-cut contract are vertical.
- Roof-front round r 0.12 and plan corner r 0.10: the references are slightly rounder; larger radii break
  the header and windscreen frame fit.
- Rear band at 0.92 to 1.235 for continuity with the flanks; `rear.png` alone reads about 1.01 to 1.31
  (inconsistent with the side views).
- `right.png` places its wheels about 0.3 m off the contract axles (wheel centres at columns 281.5 and 752):
  the right frames follow the body ends, not the reference wheels.
- Right band steps down to 0.92 between z 4.70 and 4.86 (hidden behind the grille end) so its end face matches
  the rear wrap; a part-overlapping end face made the EXACT boolean drop the whole panel.
- Livery end pieces (nose wrap, mask, rear wrap, swoosh tips) join after the arch cut: faces they share with the
  flank panels came out of EXACT as open edges.
- Intake slots on both A/C caps: the front and rear elevations agree, the top view shows only the front.
- Under-mirror on the left (door side) only, as in all views.
- Rim vent holes skipped: budget, and they must spin with the rim.
- Wheels 16 segments; nut rings in NEAR, so FAR shows plain rims.
- Fine frame members (transoms, mullions, leaf splits, bottom rails, wipers, louvre beds) in NEAR, so LOD1
  shows plain bays.
- Rear window glass drawn to the reference (x ±1.11, y 1.92 to 2.66) over black backing; the cabin aperture is
  unchanged.

## Requests (outside these files; local constants used meanwhile)

- `bus_dims.py`: band 0.76 / 1.22 to 0.805 / 1.235, plus a left aft-band bottom of 0.92 (`body.py` uses local
  `BAND_BOT`, `BAND_TOP`, `BAND_BOT_AFT`).
- Cabin owner: enlarge the rear window aperture to x ±1.11, y 1.92 to 2.66 to match the drawn glass.
- Tests / SPEC owner: `wheel_*_nuts` now live in NEAR (LOD0 only) and `roof_grilles` is gone (now NEAR
  `roof_slats`); no test or `src/` file names either today, but SPEC.md's collection notes should say so.

## Open items

- Windscreen rake (see decisions) if the cabin contract can move.
- Rim vent holes, middle-door header indicator, A/C top screws and seams: skipped for budget.
- `bus_geom.swoosh` is now unused (dead code, left in place).
- `driver_station` (NEAR, not these owners) has 80 open edges near the dashboard (Blender closed-shell check).

## Combined master

The final body cut and cabin lining use the larger rear aperture from the turnaround. The livery
band dimensions and the 1.29 m windscreen cut now come from `bus_dims.py`. The inboard tyre profile
drops one ring per wheel to keep the shared shell within 6,200 triangles. The outboard profile and
calibrated collision dimensions are retained. The owner comparisons above precede those changes.
