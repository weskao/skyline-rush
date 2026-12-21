# TOK-BUS-01 performance comparison

**LOCAL-CHROME** on Apple M4 with the ANGLE Metal hardware renderer. A is `797c58ed390f1b37b2608487170083d5c3c01b21`, before the rebuild. B is `c2662ebdf51f304c93b0d9f63e2bb68d8c5b9eb9`, the combined bus before merging Tokyo road and rail changes. B includes the runtime slots and both final GLBs.

## Alternating phone-viewport runs

Ran `scripts/thermal-compare.mjs` in A–B order three times with `THERMAL_FRAMES=180 THERMAL_VIEWPORT=390x844 THERMAL_DPR=3`. Each invocation used a fresh Chrome process, with a fresh navigation for home and racing. Both sides used the High tier, 585 × 1266 render resolution, effective DPR 1.5, 4× MSAA, seed 12345 and a 60 FPS target. The scripted throttle and boost reached 213.7418 m when racing.

| Round | Scene | Draws A → B | Triangles A → B | CPU submission p50 / p95 A → B (ms) | GPU p50 / p95 A → B (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Home | 348 → 349 | 303,303 → 301,363 | 3.10 / 7.70 → 3.10 / 6.40 | 4.32 / 4.87 → 4.55 / 4.70 |
| 1 | Racing | 563 → 565 | 264,535 → 263,931 | 3.60 / 8.60 → 3.50 / 8.20 | 4.34 / 5.07 → 4.70 / 4.85 |
| 2 | Home | 348 → 349 | 303,303 → 301,363 | 3.10 / 7.50 → 3.10 / 7.50 | 3.94 / 4.71 → 4.44 / 4.63 |
| 2 | Racing | 564 → 565 | 264,707 → 263,543 | 3.60 / 8.90 → 3.70 / 8.40 | 4.89 / 5.57 → 3.97 / 4.87 |
| 3 | Home | 348 → 349 | 303,303 → 301,363 | 3.10 / 7.80 → 3.20 / 7.70 | 4.51 / 4.66 → 4.00 / 4.52 |
| 3 | Racing | 564 → 565 | 264,865 → 263,687 | 3.70 / 8.90 → 3.60 / 9.10 | 4.81 / 5.01 → 4.70 / 5.01 |

Racing medians changed from 564 to 565 draws and 264,707 to 263,687 triangles. The median of the per-run p50 frame intervals was 16.70 ms on both sides. The median of the per-run p95 values was 16.80 ms on A and 16.70 ms on B. Each scene/run had five asynchronous GPU timer samples. The 180-frame runs cover local frame cost. Sustained thermal behavior and iPhone 16 Pro measurements remain open.

## Desktop draw attribution

Ran `scripts/draw-attribution.mjs tokyo:racing --json` at 1440 × 900, DPR 1, seed 12345 and 34.5158 m. `ATTR_FRAMES=1 ATTR_SETTLE=120`. These are snapshots with the camera away from the bus interior. The frame counter and intercepted scene draws count different portions of multipass rendering.

| Tier | Frame draws A → B | Scene draws A → B | Scene triangles A → B | Bus scene draws A → B | Bus scene triangles A → B |
| --- | ---: | ---: | ---: | ---: | ---: |
| Medium | 474 → 473 | 473 → 472 | 162,048 → 162,816 | 13 → 14 | 10,408 → 11,384 |
| High | 602 → 602 | 607 → 607 | 251,594 → 250,658 | 17 → 18 | 13,176 → 12,400 |

The `src/performance-evidence.ts` Tokyo scenery baseline remains 657 draws and 40,833 triangles. The existing Tokyo Medium scenery-only ceiling remains 140,000 triangles. The attribution table includes vehicle geometry and render passes.

After merging the branch's road and rail work, the Tokyo Phase 5 browser assertions passed at Medium, 1440 × 900. The startup sample varies with live traffic and streaming. The three local observations on the merged runtime span both sides of the 140,000 scenery triangle ceiling.

| Local Chrome sample | DPR | Draws | Total triangles | Race-car triangles | Scenery triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Focused Phase 5 | 1 | 482 | 161,875 | 21,896 | 139,979 |
| Full browser suite | 1 | 488 | 177,107 | 21,896 | 155,211 |
| Phase 5 forced SwiftShader | 0.25 | 473 | 165,817 | 21,512 | 144,305 |

The SwiftShader sample exceeded the cap by 4,305 triangles. Exact-commit CI uses its own software WebGL samples. The feature branch later added a separate Medium roadside optimization in `81a026c5`. These samples predate that change, so the combined candidate still needs a budget check.

## Per-bus asset costs

**ASSET MEASUREMENT.** The high GLB contains 18,738 triangles in 309,884 bytes. The low GLB contains 4,592 triangles in 94,912 bytes. Runtime draw batches contain 18,242 triangles across 27 near draws, 5,788 triangles for the shared high shell with far windows and signs, and 4,096 triangles for Low. Other instances share the batches. Invisible lamps can reduce the active draw count.

The 14 seat assemblies provide 29 passenger places plus the driver seat and use 3,858 triangles across five near material groups. The seating adds one upholstery draw when visible. The cabin already uses the other four groups. The far LOD omits seats and their map.

Three 12-triangle sign faces share a single emissive batch per active LOD and render pass. The sign art is baked into two atlases. Geometry and emissive textures are shared across buses.

| Texture | Pixels | KTX2 bytes | Mips | Estimated full chain, 16-byte 4 × 4 blocks | Full chain, RGBA8 |
| --- | --- | ---: | ---: | ---: | ---: |
| LOD0 seat weave | 128 × 128 | 3,489 | 8 | 21,872 B | 87,380 B |
| LOD0 sign | 512 × 128 | 3,551 | 10 | 87,440 B | 349,532 B |
| LOD1 sign | 256 × 64 | 2,216 | 9 | 21,904 B | 87,388 B |

The sign textures total 5,767 bytes on disk. Medium and higher load both because the bus can cross the 40 m switch. Low loads the smaller sign atlas alone. The GPU columns estimate payload size from the mip dimensions and format. Actual GPU memory accounting depends on the runtime transcode and driver.
