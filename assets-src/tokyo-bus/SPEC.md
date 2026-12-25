# TOK-BUS-01 fidelity rebuild: shared spec

This is the contract every module owner builds to. Only the integration owner changes it, along with
`build/bus_dims.py`, `build.py`, `review.py`, the export and optimize scripts, the runtime, the
manifest, the GLBs and the tests. A module owner who needs a change here asks the integration
owner rather than working around it.

## References: open them, do not approximate

| Part | Reference (repo-relative) |
| --- | --- |
| Exterior, every view | `docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/city-bus-turnaround.webp` (crops in `assets-src/tokyo-bus/ref/`) |
| Livery, lamps at night, the board at night | `docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-city-bus.webp` |
| Interior layout, side section | `docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/longitudinal-cutaway.webp` |
| Seat plan, poles, wheelchair area | `.../bus-interior/overhead-floor-plan.webp` |
| Driver area, fare box, front door | `.../bus-interior/driver-and-front-entry.webp` |
| Middle door, cross-section, rear platform | `.../bus-interior/doors-rear-cross-sections.webp` |

- Every owner opens the images for their part and models what they show: shapes, proportions, part
  positions, colours, panel lines, lamp layout, the board, and seat form and layout.
- Where images disagree, the turnaround wins for the exterior. The floor plan wins for seat layout,
  the cutaway for heights. Record each such call under "Decisions" in your report.
- Each part is finished only after a render of it sits side by side with its reference crop, every
  difference is listed, and each is fixed or justified.

## Space, units, phases

- **Three.js car space.** One unit is one metre, Y is up, the nose points toward −Z, and the origin
  is at ground centre. The bus is right-hand drive, so the driver sits at +X. Passenger doors are
  on the left (−X).
- The roadster helpers (`part`, `node`, `box`, `extrude`, `loft`, `cylinder` from
  `assets-src/roadster2/build/roadster_geom.py`) take three.js coordinates.
- **Two phases.** Each module has `pre(cols, mats)` and/or `post(cols, mats)`.
  - `pre` builds in the unscaled 2.6 m-wide frame (`HALF_W` 1.3).
  - `build.py` then scales every collection's x by `WIDTH_SCALE` = 2.49 / 2.6.
  - `post` builds in true metres (`HALF_W_TRUE` 1.245). Round parts that must stay round (wheels,
    lamp lenses, the steering wheel, seat contours you want exact) belong in `post`.
- All dimensions come from `build/bus_dims.py`. Never write a second literal for a dimension it
  already holds; add a local constant only for detail inside your own part.
- **Fixed envelope; the turnaround and `bounds.json` are the truth.** Length is 10.0, width 2.49
  and height 3.296. Axles sit at z −2.36 / +2.86 with tyre radius 0.48. Doors are at z
  (−4.48, −3.12) and (0.88, 2.10). The floor is at 0.30 outside and the cabin floor at 0.44. The
  rear platform is at y 0.84 from z 2.30. Nothing may move these: traffic placement, collision
  and clearance depend on them.

## Collections and LODs

| Collection | Exported into | Holds |
| --- | --- | --- |
| `SHELL` | both GLBs | Everything needed to read as this bus at 30 m and beyond: body, livery, glazing frames, wheels, mirrors, roof unit, lamp housings and lit faces, the boards' frames |
| `NEAR` | full GLB only (LOD0) | Fine exterior detail that only resolves within about 25 m (lamp reflectors and projectors, bolts and nuts, small seams, wipers' arms), the whole interior, see-through `bus_glass`, the boards' LED faces on `bus_display` |
| `FAR` | low GLB only (LOD1) | Opaque `bus_glass_dark` windows, the boards' faces on `bus_display_low`, nothing else |
| `MASTER` | never | Construction helpers |

- **LOD0** is SHELL + NEAR and is drawn for buses close to the camera on Medium and above.
- **LOD1** is SHELL + FAR, drawn for every other bus and on Low. Its windows are opaque, so the
  interior is never drawn behind opaque glass.
- **Hierarchy.** An object and every one of its children share one collection; parenting across
  collections is forbidden (export deletes the dropped collection's objects). The exception is a
  SHELL empty used purely as a mount (`turn_signal_l/r`, `wheel_*`): its NEAR or FAR children must
  be created through `node()`/`part()` with that collection.
- **Mounts that animate.** Anything under `turn_signal_l` blinks as the left signal, and the same
  for `turn_signal_r`. Anything under `wheel_f*`/`wheel_r*` rolls with that axle. Front and side
  turn repeaters are children of their side's `turn_signal_*`. The wheel rig contract is unchanged
  (pivot → `_axle` → `_tire`, `_spin` → `_rim`/`_nuts`).

## Materials (palette in `build/bus_dims.py`; new names only through the integration owner)

The runtime bakes one instanced draw per (material, mount, LOD). The bus needs 21 lit groups and eight
glowing groups across both LODs. Exterior paint, trim, mirrors, step edges and rims share materials with
near-only details, so they need separate groups to omit cabin and fine geometry at distance. The taxi
pool keeps its 10 / 6 slots.

| Material | Use |
| --- | --- |
| `bus_paint` | Cream body, inner wall panels, ceiling (with `bus_trim` seams) |
| `bus_livery` | Dark-green band and swoosh |
| `bus_glass` | See-through glazing (LOD0) |
| `bus_lens` | Near-clear dark cover over lit faces: lamp outer lenses, board cover glass (LOD0); keeps the lit hue (integration, 2026-12-08) |
| `bus_glass_dark` | Opaque windows, FAR only |
| `bus_mirror` | Mirror glass, chrome, lamp reflectors and projector bowls |
| `bus_trim` | Black plastic, rubber, window frames, dash, seat back shells, lamp bezels and housings |
| `bus_rim` | Brushed metal: rims, nuts, seat frames and pedestals, fixings, kick plates |
| `bus_tire` | Tyres only |
| `bus_seat` / `bus_seat_priority` | Moquette: dark green with weave; blue priority seats |
| `bus_pole` | Yellow poles, grab rails, hand straps, step-edge strips |
| `bus_floor` | Grey non-slip floor, step treads |
| `bus_cabin` | Warm ceiling light strips |
| `bus_lamp` | Headlamp and position lamp lit faces (white) |
| `bus_light` | Brake and tail lit faces (red), high-mount stop lamp |
| `bus_led` | Amber: turn signals, side markers, side repeaters, reverse lamps are NOT amber (see lamps) |
| `bus_display` / `bus_display_low` | LED destination boards; carry an emissive texture (below) |
| `bus_nozzle`, `bus_fan` | Flight parts; leave as they are |

- **Reverse lamps** are white, so they use `bus_lamp`.
- **Textures** may appear only on these:
  - `bus_display` (emissive, at most 512×256).
  - `bus_display_low` (emissive, at most 256×128).
  - `bus_seat` and `bus_seat_priority` (base colour weave, at most 128×128, tiling).
- Each textured mesh sets the object custom property `keep_uv = True` and authors its own UVs;
  untextured meshes ship without UVs to avoid splitting otherwise identical vertices at atlas seams.
  The texture is generated by the build script (numpy/bpy, deterministic, using Blender’s bundled Noto CJK) and
  packed into the .blend so the GLB exporter embeds it.
- **Lighting rule** (`.claude/rules/vehicle-lighting.md`): emissive plus the existing bloom only,
  never a Blender or three.js light. No lit face may glare in daylight, so keep the emit strengths
  in the palette.

## Naming (the tests key on these)

- Objects are `<part>_<detail>` in snake case. Keep the names below exactly; anything else is free
  within your prefix.
- **Body / details (B):**
  - `body` (the hull, SHELL) and `livery`.
  - `glass` (NEAR) and `glass_far` (FAR).
  - `mirror_l`, `mirror_r`, `roof_unit`.
  - `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` (rig unchanged).
- **Lamps / boards (D):**
  - `headlamp_l`, `headlamp_r` (SHELL).
  - `tail_light_l`, `tail_light_r` (SHELL).
  - `turn_signal_l`, `turn_signal_r` (SHELL mounts).
  - `stop_lamp_high`.
  - Boards: `destination_front`, `destination_side`, `destination_rear` (NEAR, `bus_display`) and
    `destination_front_far`, `destination_side_far`, `destination_rear_far` (FAR,
    `bus_display_low`).
  - Board frames: `destination_*_frame` (SHELL).
- **Driver / entry (E):** `driver_station`, `driver_platform`, `fare_box`, `ic_reader`,
  `driver_partition`, `front_entry_*` (all NEAR).
- **Seats (F):**
  - Every seat is its own object `seat_<variant>_<nn>`, parented to the NEAR empty `cabin_seats`.
  - Variants: `standard`, `priority`, `foldup`, `rear`, plus `driver_seat`, built and placed by F with its
    origin at `(DRIVER_X, DRIVER_FLOOR, DRIVER_SEAT_Z)`; E builds the platform top at
    `DRIVER_FLOOR` around it.
  - The object origin is the seat's floor-centre point, and its −Z axis is the way it faces.
- **Cabin (G):** `cabin_floor`, `cabin_ceiling`, `cabin_walls`, `cabin_poles`, `cabin_straps`,
  `cabin_lights`, `cabin_wheel_tubs`, `rear_platform`, `wheelchair_area`, `stop_buttons` (all
  NEAR).

## Triangle budgets (after `build.py`, before optimize; the build prints them per collection)

| Owner | SHELL | NEAR |
| --- | ---: | ---: |
| B body + details (body, livery, glazing frames, doors, bumpers, wheels, mirrors, roof A/C, grilles) | 5,000 | 2,500 |
| D lamps + boards | 900 | 1,500 |
| E driver + front entry | 0 | 2,000 |
| F seats (all of them) | 0 | 4,000 |
| G poles, floor, ceiling, walls, rear, chassis | 300 | 3,500 |
| **Total** | **≤ 6,200** | **≤ 13,500** |

- FAR stays at 300 triangles or fewer.
- Packed LOD0 is 18,738 triangles and 309,884 bytes. The manifest caps it at 19,700 triangles (the
  SHELL + NEAR limits), 325,000 bytes and 512 px per texture side. The 15 KB space covers small exporter
  variations after untextured UVs were removed. LOD1 is 4,592 triangles and 94,912 bytes against the
  original 6,000-triangle and 120,000-byte limits, with a 256 px texture cap.
- Traffic triangles count as scenery in the performance gate, so LOD1 (what most buses draw) must
  stay close to today's bus. Spend triangles where they read: silhouettes, lamp and board detail,
  and seat contours. Flat panels need none.
- Use `cylinder`/`loft` segment counts proportional to on-screen size: 8–12 for small round parts
  and 16–24 for lenses and the steering wheel.

## Seats (F): one parametric builder

- `build/seat.py` holds a function such as
  `seat(variant, width, depth, back_h, bolster, piping, headrest, grab, mount, frame, lod)` with a
  catalogue docstring (`Knobs`, `Variant nodes:`, `Used by:`, per `.claude/rules/prop-reuse.md`).
- Defaults build the standard seat. The geometry has:
  - a contoured cushion and back with side bolsters;
  - a seam or piping line and a top grab handle or headrest;
  - a `bus_trim` back shell and a `bus_rim` frame;
  - a pedestal, or a cantilever wall mount, with fixings.
- `build/seating.py` places the seats from the floor plan's layout table. Seats are in NEAR only.

## Lamps and boards (D)

- **Front.** Model the housings, a clear outer lens (`bus_lens`), an inner reflector or projector
  (`bus_mirror`), separate low and high beams, amber turn lamps, position lamps, a bezel, side
  markers and side repeaters.
- **Rear.** Model the combination cluster (brake/tail `bus_light`, amber turn `bus_led`, white
  reverse `bus_lamp`), the high-mount stop lamp and the plate lamp, as far as the turnaround shows
  them.
- **Boards.** Every board reads exactly `渋谷駅` (U+6E0B U+8C37 U+99C5): never 涉 or 澁. Add a
  route number only if the reference shows one.
  - The look is a dot matrix: lit amber dots with faint unlit dots between them.
  - Each board sits in a recessed, glazed panel with a frame.
  - The texture is baked at build time, with mipmaps and no runtime text.

## Integration decisions

- The turnaround sets the windscreen's lower edge at 1.29 m. The dash ends below it and the front
  board has the black 2.56–2.90 m surround. The side board sits in the door header, clear of the strip.
- The turnaround also sets the larger rear glazing. The body cut, both glass versions and rear lining
  use the same aperture. The exterior notes record the livery and wheel reference decisions.
- The floor plan supplies seat and pole placement. Keep the driver platform at 0.60 m, a 0.16 m
  step above the 0.44 m cabin floor. The longitudinal cutaway shows a higher riser, which would lift
  the driver's seat and dash into the turnaround's windscreen. The tub and seat plinth share the
  1.07 m top needed to clear the fixed wheel envelope.
- The earlier task describes the windows as opaque. The original GLB already used tinted glazing
  at alpha 0.31 (since `9a68e6ad`). Preserve that tint and opacity on LOD0. LOD1 has opaque glazing
  and omits the interior. The windscreen and cabin glass follow the same aperture in both LODs.
- The turnaround shows front and rear destinations. The requested side board uses the same
  `渋谷駅` artwork in the left front-door header. `bus_geom.destination()` is unused now that the
  boards use packed textures. It remains available for Blender source work.

## Render conventions and evidence

- Review renders come from `assets-src/tokyo-bus/review.py`:
  ```
  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-bus/review.py -- <out> [glb|blend] [--only a,b] [--view name:px,py,pz:tx,ty,tz[:lens]]
  ```
  The orthographic views use 87.8 px/m, matching `ref/*.png`, so they overlay the references.
- Evidence goes under
  `docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/tok-bus-01-fidelity/<part>/`:
  - `before.png` and `after.png`;
  - `compare.png`, the render beside its reference crop;
  - a short `notes.md` listing the differences found and fixed, and the decisions.
- Keep each PNG at 1280 px wide or less.
- Acceptance captures of the game come only from real WebGL (integration owner); Crucible renders
  are never acceptance evidence.

## Ownership and commits

| Owner | Files (only these) |
| --- | --- |
| B | `build/body.py`, `build/details.py`, `build/bus_geom.py` (shared helpers: add, never change a signature others use) |
| D | `build/lamps.py`, `build/display.py` (texture) |
| E | `build/driver.py` |
| F | `build/seat.py`, `build/seating.py` |
| G | `build/cabin.py` |
| Integration | everything else: this spec, `bus_dims.py`, `build.py`, `review.py`, scripts, `src/`, `tests/`, manifest, GLBs, `.blend`, `bounds.json`, `TODO.md` |

- An owner commits only their files and their evidence folder: no `.blend`, `bounds.json`, GLB,
  manifest or test changes, and no push.
- The local build check is `"$BLENDER_BIN" --background --factory-startup --python
  assets-src/tokyo-bus/build.py`. It must succeed and print `TOKYO_BUS_SUMMARY`. Afterwards,
  `git restore assets-src/tokyo-bus/tokyo-bus.blend assets-src/tokyo-bus/bounds.json`.
- The report gives the commit SHA, triangles per collection for your part, the reference-vs-render
  differences fixed, the decisions, and anything left open.
