# TOK-BUS-01 rebuild evidence

[The turnaround](../city-bus-turnaround.webp) governs external proportions. [The interior reference set](../bus-interior/README.md) supplies the aisle, seats and driver station. The [source spec](../../../../../../../assets-src/tokyo-bus/SPEC.md) records which dimensions and details won when the views differed, including the 1.29 m windscreen lower edge and the 0.60 m driver platform. The old `bus_geom.destination()` geometry helper remains in the Blender source after the switch to baked LED dots.

## Blender source comparisons

**BLENDER.** Each comparison shows the reference, the old master render and the combined master render. The reference crops and before renders are unchanged.

| Area | Three-panel comparison |
| --- | --- |
| Turnaround profile, window frames and exterior trim | [Body](body/combined-compare.webp) |
| Aisle, wheel tubs, rear platform and fittings | [Cabin](cabin/combined-compare.webp) |
| Right-hand driver station, fare box, reader and entry | [Driver and entry](driver/combined-compare.webp) |
| Regular, priority, fold-up and rear seating | [Seats](seats/combined-compare.webp) |
| Lamps and destination board | [Lamp assembly](lamps/combined-compare.webp) |

The combined master measured 6,176 shell, 12,562 near and 108 far triangles. A Blender surface check on the four broad-phase cabin overlaps found no vertices more than 1 cm inside the paired meshes.

## Actual game imagery

**LOCAL-CHROME WebGL** on Apple M4 with ANGLE Metal. The capture follows the parked bus in the live Tokyo race at seed 12345, around the 625 m bay. A diagnostic camera moved around and into the bus while the player was stationary. These use the game's traffic batches, loaded KTX2 textures, lighting and postprocessing. Crucible and Three-Live were unavailable for acceptance.

![Highlighted day and night WebGL crops showing all three 渋谷駅 destination boards](webgl/boards.webp)

All three signs read 渋谷駅 in the close views during the day and at night. The 馬 radical of 駅 has fewer visible dots than the other strokes. The side lettering is small at full-bus framing. The low atlas preserves an amber sign at distance.

| View | Day · High | Night · High |
| --- | --- | --- |
| Front, headlamps and sign | [Day](webgl/day-high-front.webp) | [Night](webgl/night-high-front.webp) |
| Rear, tail lights and sign | [Day](webgl/day-high-rear.webp) | [Night](webgl/night-high-rear.webp) |
| Side, left-side doors and trim | [Day](webgl/day-high-side.webp) | [Night](webgl/night-high-side.webp) |
| Side sign over the front door | [Day](webgl/day-high-side-board.webp) | [Night](webgl/night-high-side-board.webp) |
| Three-quarter exterior | [Day](webgl/day-high-beauty.webp) | [Night](webgl/night-high-beauty.webp) |
| Aisle, seat weave, straps and roof lights | [Day](webgl/day-high-cabin.webp) | [Night](webgl/night-high-cabin.webp) |
| Right-hand dash, fare reader and guard | [Day](webgl/day-high-driver.webp) | [Night](webgl/night-high-driver.webp) |
| Just inside 40 m | [Day](webgl/day-high-near.webp) | [Night](webgl/night-high-near.webp) |
| Just outside 40 m | [Day](webgl/day-high-far.webp) | [Night](webgl/night-high-far.webp) |

Additional views include [Ultra rain desktop](webgl/rain-ultra-beauty.webp), [Medium fog portrait at 390 × 844](webgl/fog-medium-portrait-portrait.webp), [Low day landscape at 844 × 390](webgl/day-low-landscape-side.webp) and [High night landscape at 844 × 390](webgl/night-high-landscape-beauty.webp). Both phone views are desktop Chrome at phone viewport sizes. Physical iPhone 16 Pro acceptance remains open.

Near glazing retains the 0.31 alpha that was already present in `9a68e6ad`. Older handoff wording described it as opaque. The 40 m swap has a visible change, clearest in daylight, as cabin detail gives way to flat blue-grey glazing. The window outline and board placement hold. The day and night LOD pairs reused their respective shader program counts throughout the transition. The far windows are opaque and the interior batches are absent for those instances.

## Unchanged visual harness

**LOCAL-CHROME.** Ran `scripts/final-report/visual-fidelity.mjs` against the original `797c58ed` checkout and integrated bus `c2662ebd` before the road and rail merge. The script captured 20 scenes. The required maximum channel delta of 1 failed. All repeat candidate captures had max delta 0 and there were zero captured errors. The other 14 original-to-candidate comparisons had max delta 0.

| Scene | Max channel delta | Pixels over 1 | Pixels over 8 |
| --- | ---: | ---: | ---: |
| [Mobile Tokyo home](visual-diffs/m-home-tokyo.webp) | 206 | 2,394 | 1,143 |
| [Mobile Tokyo race High](visual-diffs/m-race-tokyo-high.webp) | 234 | 20,359 | 13,896 |
| [Mobile Tokyo photo](visual-diffs/m-photo-tokyo.webp) | 55 | 1,726 | 727 |
| [Desktop Coast home](visual-diffs/d-home-coast.webp) | 6 | 5 | 0 |
| [Desktop Tokyo race High](visual-diffs/d-race-tokyo-high.webp) | 233 | 44,496 | 31,937 |
| [Desktop Tokyo photo](visual-diffs/d-photo-tokyo.webp) | 55 | 1,224 | 544 |

The comparison images show original, candidate and the difference amplified 8×. The visual gate failed and exact-commit CI remains pending. See the [performance comparison](../../../../../../performance/tokyo-bus-fidelity.md) for the matched runs, per-bus triangle counts and texture measurements.

The merged candidate `b6cfee62` also ran all 20 scenes against `797c58ed`. The merged [desktop Tokyo race](visual-diffs/merged-d-race-tokyo-high.webp) peaked at 229 (58,892 pixels over 8). The other Tokyo maxima were 206 for mobile home, 223 for mobile race, 186 for mobile photo, and 187 for desktop photo. All candidate repeats again peaked at 0 with zero captured errors. The Coast desktop home sample again had five pixels over 1. Comparing `797c58ed` to itself reproduced the Coast measurements exactly, with max delta 6, 21 changed pixels, five over 1 and none over 8.
