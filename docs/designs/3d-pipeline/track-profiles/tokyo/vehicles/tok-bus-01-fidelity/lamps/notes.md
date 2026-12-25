# TOK-BUS-01 lamps and destination boards (owner D)

Code: `assets-src/tokyo-bus/build/lamps.py` (lamp species, placement, SHELL mount empties) and
`assets-src/tokyo-bus/build/display.py` (dot-matrix texture, board builder). Both run in the POST phase,
in true metres.

Evidence: `before.webp` / `after.webp` show front, rear, front_lamps, rear_lamps, the three board close-ups
and the left elevation, all rendered with `review.py`. Each `compare_<view>.png` shows the reference crop,
then the before render, then the after render.

## Triangles (lamps and boards only)

| Collection | Before | After | Budget |
| --- | --- | --- | --- |
| SHELL | lamp boxes plus text meshes | 800 | ≤ 900 |
| NEAR | 0 | 880 | ≤ 1,500 |
| FAR | 0 | 36 (three `_far` faces) | total FAR ≤ 300 (build FAR total 132) |

Build totals after the change: SHELL 4,616, NEAR 1,908, FAR 132. `bounds.json` is unchanged.

## Differences fixed

- **Front lamps.** Before: bare white discs on a flat face. After, one parametric unit per side
  (`front_unit`):
  - black `bus_trim` housing with a swept inner corner, as in the reference
  - bezel ring and clear `bus_glass` lens
  - `bus_mirror` bowls behind both beams
  - low beam lit face (r 0.056) on the outside and a smaller high beam (r 0.034) on the inside, matching
    the bright-outer, dim-inner daytime reference
  - amber turn lamp at the outer end, with a short wrap onto the flank
  - rectangular bumper position lamp in its own bezel
- **Rear lamps.** Before: a red bar with an amber block. After, a vertical cluster per side, 0.94–1.175 m
  out and 0.82–1.69 m up, as in the reference. From top to bottom: amber turn, tail (smaller lit face,
  so it reads dimmer), brake, white reverse. Each cell has a mirror reflector, and the cluster has a black
  plate and a clear lens. Also added: a high-mount `stop_lamp_high`, a `plate_lamp` above the plate, and
  red bumper lamps.
- **Side lamps.** Before: none. After, at y 0.56 on both flanks:
  - a turn repeater at z −3.03, under `turn_signal_<side>`
  - amber markers at z −1.60, 2.22 and 3.65, placed from both side elevations, calibrated by the axles
- **Clearance lamps.** Small amber lamps at the front top corners and red ones at the rear top corners.
- **Boards.** Before: extruded text meshes in `bus_led`. After: a recessed glazed panel per board:
  - SHELL `bus_trim` frame standing 48 mm proud
  - LED face set back 20 mm, textured, NEAR `bus_display` plus a FAR `bus_display_low` copy
  - NEAR cover glass, 40 mm out
- **Glyphs.** The first texture pass filled 駅's counters into a blob because the curve offset merged
  outlines before Blender's fill. The offset is gone: the regular weight is used with a 0.30 coverage
  threshold. Renders read 渋谷駅 (U+6E0B U+8C37 U+99C5), never 涉 or 澁. `display.py` asserts the string.
  There is no route number because the reference shows none.

## Decisions

- **Mounts.** Every turn lamp and repeater on a side is merged into `turn_signal_<side>_lamps`, a child
  of the SHELL empty `turn_signal_<side>`. `turn_signals`, `headlamp` and `tail_light` stay as group
  empties, so the old manifest names still resolve. Lit faces are SHELL; reflectors, lenses and bezels are
  NEAR. Only emissive palette materials are used, with no light objects.
- **Board sizes and placement.**

  | Board | Width × height | Centre | Placement |
  | --- | --- | --- | --- |
  | Front | 1.40 × 0.28 m | y 2.72 | Above the windscreen |
  | Rear | 1.10 × 0.26 m | y 2.645 | At the top of the rear face |
  | Side (−X flank) | 1.00 × 0.20 m | y 2.615, z −3.76 | On the black strip over the front door |

  The side elevation shows no lit text on that strip (y 2.49–2.78, z −4.53 to −3.14), only a grey bar.
  The brief puts the side board there, so it is centred on that strip.
- **Texture.**
  - Generated at build time from Blender's bundled Noto Sans CJK Regular (the font `bus_geom.destination`
    already used).
  - Grid of 128 × 32 dots, 4 texels per dot: LOD0 is 512 × 128 and LOD1 is its exact 2 × 2 box filter,
    256 × 64.
  - Glyphs are 22 dots tall with 8-dot gaps.
  - Both images are packed and drive Emission Color on `bus_display` / `bus_display_low`. Emission
    strength stays at the palette's 1.8.
  - The wiring is done by `display.wire`, so `build.py` is untouched.
  - The faces author their own UVs and set `keep_uv`. Rows are cropped evenly, so dots stay round on every
    face aspect.
- **Lamp colours.**
  - Rear clearance lamps are red `bus_light`. In the reference they are the same orange-brown as the
    stop lamp, but the spec makes stop and tail red.
  - Front clearance lamps are steady amber and are not under the turn mounts.
  - The reverse lamp is emissive white (`bus_lamp`). The daytime reference shows it unlit grey.
- **Front housing width.** The outer edge is clamped at x 1.20 m, against about 1.22 m in the normalised
  reference, so the housing stays inside the 1.245 m half width.

## Open items

- **Cover glass.** The cover uses `bus_glass` (alpha 0.31, blue-grey). In the review renders it greys the
  amber text, while the reference reads bright amber on black. A dedicated low-alpha, near-black board
  glass needs a palette entry in `bus_dims.py`, which is outside this owner's files.
- **EEVEE dots.** The review EEVEE renders show the lit dots merged. A Cycles render of the same blend
  shows the dot grid, so the texture is correct. Confirm the look in the game runtime.
