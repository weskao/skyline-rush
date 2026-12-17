# Drift effects: depth, contact and trail readability

Reference points, not assets: [Forza Horizon 5](https://forza.net/news/forza-horizon-5-road-to-mexico-october-update) treats tyre smoke as volume; [Need for Speed Unbound](https://forums.ea.com/discussions/need-for-speed-unbound-discussion-en/under-the-hood-show-up-and-show-off/9398276/replies/9398282) separates restrained smoke and trails from expressive driving effects. Skyline Rush keeps the contact marks and road readable underneath the cosmetic layer.

| Drift finish | Visual layers |
| --- | --- |
| Classic rubber | Existing rubber and fine, neutral expanding dust, without a colored ribbon |
| Embercut | Crossed tongues lean into the tyre wake, with hot tips and rising embers |
| Prism Ribbon | Ordered spectrum ribbon and small rotating, faceted flakes |
| Glacier Fracture | Face-lit translucent shards lift and settle through the ribbon |
| Voltage Arc | Short sparks and branches sit close to the road, then extinguish |
| Nebula Dust | Low purple wisps diffuse behind the wheels; isolated star-like highlights drift upward |

The Garage and the driving scene call the same `createSkidMarks` renderer. Tyre instances use the road frame and distance-spaced contact samples; age, wake and orientation run on the GPU. Each style submits one instanced accent mesh within the existing quality budgets. Low/reduced motion suppress the accent pool. Coming Soon bundle restrictions and vehicle handling remain unchanged. No image or alternate preview VFX renderer is required.

Review at matched skin, car, frame, viewport and quality. Check silhouette, rear tyre attachment, fading, readable lane edges and reduced-motion controls. Software Chromium does not establish physical-device GPU timing.
