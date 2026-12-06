# Propulsion light trails

## Target and references

Make the four rear nozzles legible as individual light sources in chase and Inspect cameras. Use the supplied close-up for blue-white shafts, a small nozzle flare, dark gaps and irregular breakup. [EA's Need for Speed Unbound](https://www.ea.com/games/need-for-speed/need-for-speed-unbound/features) and [Gameloft's Asphalt Legends](https://gameloft.helpshift.com/hc/en/15-asphalt-legends/faq/606-how-do-i-perform-a-nitro-shockwave/) make an ordinary acceleration and a stronger burst perceptually distinct. Borrow that clarity, not the whole-screen treatment. [W3C's flash guidance](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) informs the motion budget; a bounded shader is not a claim of WCAG conformance.

| Appearance | Read |
| --- | --- |
| Standard thruster | Cool, separate beams with a steady near-nozzle highlight and a broken shoulder |
| Ion | Tightest cyan shaft, with faster-looking fine filaments |
| Plasma | Warmer, broader braided shoulder; retain dark gaps between jets |
| Void | Its own per-nozzle shafts (like the other thrusters) under tapered violet rays with a soft helix; the rays grow longer, brighter and faster with car speed, capped at the earlier brightness |
| Standard NITRO | Gold-tinted shared exhaust and existing world-space wake |
| Cyan / Gold / Crimson / Nebula | Long thin filament / slow amber bands / soft red segments / violet double ribbons |

## Rendering contract
Read the project’s [existing nitro design study](../nitro-flame/DESIGN.md) for the Motorfest, Hot Pursuit Remastered and Burnout Paradise references and why a billboard fails in chase view.

The optics are procedural Three.js shaders using the existing shared flame texture, additive meshes and allocated particles, with no new passes, dependencies, or baked images. The jet shoulders and road reflection remain subordinate to the shaft. The NITRO plume, halo and road glow retain the base motion rate on a chain; only the narrow filaments accelerate. The existing ignition starts, VFX quality and comfort behavior, paint and nozzle attachment, inventory, camera and race simulation remain in place. No separate combined effect was added.

## Verification

Use the same rendering path on the two cars and the paired same-track capture source. Review Garage Inspect with BOOST and NITRO selected separately, chase footage on light and dark roads, and the High landscape veil measurement. Avoid interpreting a brighter preview as improved legibility unless gaps persist and the body remains readable.

- Component and shader checks: `node --test tests/propulsion-optics.test.js tests/sprint-plume*.test.js tests/nitro-trail-comfort.test.js`.
- Live Garage catalog: `PROPULSION_CAPTURE=1 pnpm run test:browser -- tests/propulsion-looks-browser.spec.js`.
- Chase and glare: see the capture commands in the sprint-plume rule and `tests/sprint-plume-veil-browser.spec.js`.
- Browser rendering and physical-phone acceptance are separate checks.

### Visual review passes

Matched Chromium/SwiftShader captures used the production Garage stage and procedural Roadster, a fixed rear three-quarter camera and the same shader clock. The first pass made the source easier to locate but still read as a bright slab behind the inner nozzles. The second pass steepens optical falloff across each shaft, fans from closer to each mouth and fades the distant core without reducing its near-nozzle definition. Cyan NITRO stays a separate cooler, longer cue. These fixed-camera comparisons are not all-car, race or physical-device acceptance.

In the follow-up, the real race renderer's near-axial chase view showed the soft shoulders of adjacent jets piling up into a pale patch. The shared tube now reduces only the broad shoulder for near-axial views, with a smooth return to the original side-on appearance. The fine shaft, nozzle highlight, shader caps, timing, mesh envelope, and the independent trail and Void materials did not change. A softer shoulder preserves gaps without adding light or draw calls. Review the matched default BOOST and NITRO cases separately; these are not an all-car/race matrix or a physical-device comfort test.
