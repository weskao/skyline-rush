# Vehicle-door BEFORE evidence

Source and assets at `d659ac39625bfcd3c4906d4c1a30e5ccaa1eb7dd`. Browser evidence is **LOCAL-CHROME** (`local-chromium`, Chrome 159.0.8154.59, WebGL 2, hardware backend identified by the renderer string). The desktop is 1440×900. The 390×844 and 844×390 presets emulate a touch phone in portrait and landscape at DPR 1. Viewport dimensions in filenames refer to CSS pixels. A WebGL canvas image can be shorter than its viewport.

[Capture index](captures.csv) names every image, its model and LOD, the measured travel on its pass, and where to look. It includes 576 whole-car WebGL frames, 384 WebGL detail frames and 48 browser screenshots with the Garage or Studio UI at full opening. Every car, screen, viewport and graphics tier has opening and closing frames at 0%, 10%, 25%, 50%, 75% and 100%. Both sides have shut-line views at opening 0%, and hinge views at opening 50% and 100% and closing 50%. `pos-x` and `neg-x` refer to the model-space sides.

| Car | What the baseline shows | Representative desktop High frames |
| --- | --- | --- |
| Stratosway R2 | A wedge opens between the upper door frame and the fixed windshield surround. At mid-travel and full lift, the raised panel appears to float beside the front upper A-pillar. The cowl-side gap reappears at the same point on closing. Closed, the front line is faint and the dark sill is easier to see than the rest of the perimeter. | [Closed side](roadster2-studio-opening-000-shutline-pos-x-1440x900-high.webp) · [Garage opening 50%](roadster2-garage-opening-050-hinge-pos-x-1440x900-high.webp) · [Studio opening 100%](roadster2-studio-opening-100-hinge-pos-x-1440x900-high.webp) |
| Vantaire GT | The front cut edge behind the front wheel and below the mirror reads as a separated skin. The split is thin at mid-travel and opens into a dark gap near the base of the side glass at full swing. The rear cutout is exposed above the fixed intake. Closed, the red reflections break up the faint front and rear shut lines. | [Closed side](crimson-gt-studio-opening-000-shutline-pos-x-1440x900-high.webp) · [Garage closing 50%](crimson-gt-garage-closing-050-hinge-pos-x-1440x900-high.webp) · [Studio opening 100%](crimson-gt-studio-opening-100-hinge-pos-x-1440x900-high.webp) |
| Riftfin T2 | The forward edge of the sculpted panel looks suspended between the windshield cut and the lower front jamb. The recess opens into a dark split at mid-travel, and the lower front edge and sill are visibly offset at full swing. The photographed angles show no clear bridge across the upper split. Closed, the recess dominates and softens the door perimeter. | [Closed side](riftfin-t2-studio-opening-000-shutline-pos-x-1440x900-high.webp) · [Garage opening 50%](riftfin-t2-garage-opening-050-hinge-pos-x-1440x900-high.webp) · [Studio opening 100%](riftfin-t2-studio-opening-100-hinge-pos-x-1440x900-high.webp) |
| Cyan Widebody GT | A vertical gap opens below the body-fixed mirror and widens where the window frame pulls away from the cowl. At full swing, the cyan accent on the panel swings away from the fixed sill stripe, exposing the forward split. Closed, the accent and sill dominate while the front and rear perimeter remain fine. | [Closed side](cyan-widebody-gt-studio-opening-000-shutline-pos-x-1440x900-high.webp) · [Garage closing 50%](cyan-widebody-gt-garage-closing-050-hinge-pos-x-1440x900-high.webp) · [Studio opening 100%](cyan-widebody-gt-studio-opening-100-hinge-pos-x-1440x900-high.webp) |

The gaps are clearest in the hinge views on both LODs. At 10% and 25% the whole-car views are useful as movement references, especially when the edge is too small to resolve on a phone layout. Closed views show the seam that the car returns to at closing 0%. These are visual observations from sampled frames.

## Repeat the capture

- Build with `pnpm run build`, then `node scripts/build-garage-browser.mjs` for the Garage browser build. Both completed. The visual capture used the original game modules on Vite with temporary in-memory capture hooks and the real door switch. Open each car from a fresh guest save with synthetic Career stars, stock paint and factory rims. Select High or Low, disable equipment preview VFX via the Garage switch, leave reduced motion off and select Studio's Side preset. Keep the normal Garage layout and camera for whole-car frames.
- Step only the timestamp given to `createDoorTravelClock` at the real frame update. Advance by the requested fraction of 850 ms opening and 680 ms closing after the corresponding switch action. Read travel back from the renderer's stage and capture after the real composer draw at that amount. The scratch hook held Garage's stage teardown until the sampled close finished. Garage opening 0% shows the normal closed landing, and Garage closing 0% shows the restored closed shell on the door-preview stage before teardown. Hinge and shut-line views rerender the same scene with a closer model-relative camera. UI screenshots confirm the active page and switch state at 100%.
- Each fresh context requested the matching High or Low GLB successfully and the capture checked for its mounted car model. The draw calls and triangles in the CSV are Three.js composer totals from each whole-car frame, including the scene and enabled passes. Alternate camera and UI frames omit counters.

## Baseline numbers

**LOCAL-NODE** at the source SHA above. On-disk GLB bytes were checked against the corresponding Git blobs. The node audit reads the GLB JSON chunks.

| GLB ID | High bytes | Low bytes | Authored hinge nodes in each LOD |
| --- | ---: | ---: | --- |
| `roadster2` | 1,499,780 | 599,212 | 0 |
| `crimson-gt` | 1,235,788 | 567,680 | 0 |
| `riftfin-t2` | 169,872 | 115,940 | 4, fixed and leaf on both sides |
| `cyan-widebody-gt` | 243,428 | 124,004 | 0 |

### Garage at full opening

**LOCAL-CHROME** at the source SHA above. Built Garage browser bundle, Coast, seed 12345, stock car, original Garage camera and equipment preview VFX off. Each row used a fresh page with the Garage switch left open. After the expected GLB mounted, the app ran 6 s to settle, then collected its latest 20 s window via `?perf=deep&seed=12345`. The run used a fixed 60 FPS preference, DPR 1 and render scale 1. The built app ran without the visual capture hooks. Mixed render configurations were rejected.

Frame median and p95 are the deep profiler’s nearest-rank **present-to-present interval** in ms. Calls and triangles are the latest complete renderer frame. Canvas dimensions are the backing buffer. One BEFORE window per row provides a repeatable starting point for the later A/B comparison.

| Car | Viewport | Graphics | Canvas px | MSAA | Intervals | Calls | Triangles | Median ms | p95 ms | Stalls |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| roadster2 | 1440x900 | high | 825×552 | 4 | 1200 | 96 | 16517 | 16.70 | 16.70 | 0 |
| roadster2 | 1440x900 | low | 825×552 | 2 | 1200 | 84 | 13925 | 16.70 | 16.70 | 0 |
| roadster2 | 390x844 | high | 364×237 | 4 | 1200 | 84 | 16373 | 16.70 | 16.80 | 0 |
| roadster2 | 390x844 | low | 364×237 | 2 | 1200 | 84 | 13925 | 16.70 | 16.70 | 0 |
| roadster2 | 844x390 | high | 580×155 | 4 | 1200 | 84 | 16373 | 16.70 | 16.80 | 0 |
| roadster2 | 844x390 | low | 580×155 | 2 | 1200 | 84 | 13925 | 16.70 | 16.80 | 0 |
| crimson-gt | 1440x900 | high | 825×552 | 4 | 1200 | 95 | 38729 | 16.70 | 16.70 | 0 |
| crimson-gt | 1440x900 | low | 825×552 | 2 | 1200 | 83 | 23153 | 16.70 | 16.80 | 0 |
| crimson-gt | 390x844 | high | 364×237 | 4 | 1200 | 95 | 38729 | 16.70 | 16.70 | 0 |
| crimson-gt | 390x844 | low | 364×237 | 2 | 1200 | 83 | 23153 | 16.70 | 16.80 | 0 |
| crimson-gt | 844x390 | high | 580×155 | 4 | 1200 | 95 | 38729 | 16.70 | 16.70 | 0 |
| crimson-gt | 844x390 | low | 580×155 | 2 | 1200 | 83 | 23153 | 16.70 | 16.80 | 0 |
| riftfin-t2 | 1440x900 | high | 825×552 | 4 | 1200 | 51 | 48183 | 16.70 | 16.70 | 0 |
| riftfin-t2 | 1440x900 | low | 825×552 | 2 | 1200 | 39 | 26979 | 16.70 | 16.70 | 0 |
| riftfin-t2 | 390x844 | high | 364×237 | 4 | 1200 | 51 | 48183 | 16.70 | 16.70 | 0 |
| riftfin-t2 | 390x844 | low | 364×237 | 2 | 1200 | 39 | 26979 | 16.70 | 16.70 | 0 |
| riftfin-t2 | 844x390 | high | 580×155 | 4 | 1200 | 51 | 48183 | 16.70 | 16.70 | 0 |
| riftfin-t2 | 844x390 | low | 580×155 | 2 | 1200 | 39 | 26979 | 16.70 | 16.80 | 0 |
| cyan-widebody-gt | 1440x900 | high | 825×552 | 4 | 1200 | 81 | 37129 | 16.70 | 16.80 | 0 |
| cyan-widebody-gt | 1440x900 | low | 825×552 | 2 | 1200 | 69 | 17357 | 16.70 | 16.70 | 0 |
| cyan-widebody-gt | 390x844 | high | 364×237 | 4 | 1201 | 81 | 37129 | 16.70 | 16.80 | 0 |
| cyan-widebody-gt | 390x844 | low | 364×237 | 2 | 1200 | 69 | 17357 | 16.70 | 16.70 | 0 |
| cyan-widebody-gt | 844x390 | high | 580×155 | 4 | 1200 | 81 | 37129 | 16.70 | 16.80 | 0 |
| cyan-widebody-gt | 844x390 | low | 580×155 | 2 | 1200 | 69 | 17357 | 16.70 | 16.70 | 0 |

The High Roadster phone frames at 100% read 96 calls and 16,517 triangles in the visual run. The settled built-app profiler read 84 calls and 16,373 triangles at those two sizes. Both used the High GLB. Use the built-app table for performance comparisons.

Physical-phone measurements, GPU timing results, power and thermal readings are unavailable in this report.

The baseline module-size check reproduced the pre-existing `src/GaragePanel.vue` violation (414 lines, limit 400, excess 14) in `tests/module-size.test.js` under `.claude/rules/module-size.md`. After splitting the component by responsibility, recheck with `node --test tests/module-size.test.js`. The capture task leaves the implementation and its CI acceptance to the fix branch.
