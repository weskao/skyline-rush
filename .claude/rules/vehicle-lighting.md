---
paths:
  - "src/car-model.js"
  - "src/car-running-lights.ts"
  - "src/car-reflections.ts"
  - "src/coast-lighting.ts"
  - "src/coast-look.ts"
  - "src/garage-model-rig.ts"
  - "src/garage-model.ts"
  - "src/rear-light.ts"
  - "src/tail-light-sweep.ts"
  - "src/upcoming-lighting.ts"
  - "src/world.js"
---

# Vehicle and track lighting

- Compare the same WebGL camera and vehicle pose while isolating the direct light, environment map and bloom. Check the roof and glass on the road, during climb and while banked. Sharp GGX highlights can bloom even with a blurred environment map.
- Apply the shared outdoor roughness response in `src/car-reflections.ts` to player, rival and traffic materials. Include procedural fallbacks and GLB instances. Give each GLB instance its own materials before adjusting the finish. Use the same outdoor response when the player changes paint.
- Keep the track's light direction, scenery exposure and luminous cues readable. At Coast dusk, keep the broad wet-road and horizon highlights below the bloom threshold where they cross the driving sightline.
- Compare day, dusk, rain and night as applicable. Check both selectable car models and the graphics fallback. The guards are `tests/car-reflections.test.js`, `tests/garage-model.test.js` and `tests/coast-look.test.js`.

## Tail lights spread outward when the count starts

At the 3 of 3-2-1 the player's tail lights light up from the middle (or from each lamp's inner end) to both outer
tips, on every car whose model has a lit tail lamp.

- `src/rear-light.ts` owns the timing and draws the procedural LED. `src/tail-light-sweep.ts` applies the same spread
  to every GLB mesh whose material is named `<x>_light`; a new car gets it from that name alone.
- **Trap: a GLB car hides the procedural car, so an animation on a hidden part is not on screen.** The rig copied the
  LED's colour and power but not its width, and the scan vanished from every GLB car while its tests stayed green.
  A new animation on a procedural part needs its GLB half in `src/garage-model-rig.ts` and a test on the real GLBs.
- **The count is the clock, never frame time.** A clock that ran on frames finished behind the loading cover or the
  pre-race film, before the 3 appeared.
- Lamps can share one geometry (Cyan GT rings): keep per-lamp data in its material, never in a geometry attribute.
- Reduced motion, Comfort and VFX Off keep the lights steady.

Guards: `tests/tail-light-sweep.test.js` (every car and LOD; a car without a lit lamp is listed in `UNLIT` on
purpose), `tests/rear-light.test.js`.

## Automatic running lights

- The shared scene policy in `src/car-running-lights.ts` enables forward and rear running lamps for dark courses,
  low-visibility weather presets and the Alpine bore, before the first drawn grid frame at every graphics tier.
- Use the model's authored lenses or atlas mask first. A missing lens is fitted to the authored shell once per LOD.
  Do not infer lamp positions from the procedural Roadster, or add a point light per car.
- Keep daytime materials and the daytime countdown sweep as authored. At night the rear lamp is already lit
  at the 3, with brake and boost signals still brighter. Reuse the same policy for newly selectable cars.
- An authored lamp does not prove every lamp is authored. The Stratosway R2 GLBs carry only the full-width
  blade; its two corner headlamps (reference photo 05) are fitted lenses (`roadster2` in `LENS_STRIPS`), and the
  rig fits a listed model's lenses even when it also has `_lamp` materials. Trap (2026-12-19): the procedural
  Roadster's triangular headlamps sat in an always-hidden "concealed" group, so raising their power lit nothing;
  `bindProceduralHeadlamps` now reveals a hidden ancestor of a front lamp at night only. Guard:
  `tests/automatic-night-car-lights.test.js` (*corner headlamps*, *triangular corner headlamps*).

### R2 authored corner lamps (2026-12-19, supersedes the projected R2 fit above)

Both R2 GLBs now contain the blade, painted cover, surround, seal, optics and LED. Leave R2 out of
`LENS_STRIPS` to avoid a duplicate lit triangle. The Garage moon previously dimmed the image with
the lid still closed. The preview now uses the running-light state too. Verify actual cover and LED
visibility with `tests/garage-lighting-browser.spec.js` and check the first visible surface across
each brow in `tests/automatic-night-car-lights.test.js`. Following the fender crease at every point
bends the LED into a V in Inspect even when the front macro looks straight.
The exposed triangular optic and its brighter upper strip both use `_lamp` materials. A lit strip
alone leaves the main optic dark. The corner-headlamp test samples visible emission across both
triangles on both LODs, below and beside the strip.
