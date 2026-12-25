# Tokyo Afterdark — Shopfront variety and street-density implementation handoff

Repository: https://github.com/weskao/skyline-rush
Branch: `feature/track-reference-paths` (work only here; do not create a PR, force push, merge into develop/main, or deploy).

## Current baseline: Three.js interim implementation exists

Do not redo the first implementation. Read [threejs-implementation.md](threejs-implementation.md) and view [threejs-shopfront-review.webp](threejs-shopfront-review.webp), a geometry-derived offline render, not an in-game screenshot.

- `src/tokyo-shop-variants.ts`: authored 23 of 62 cleared High/Ultra shop plots in two districts. Preserve signed stations, existing plot transform and side; no duplicate shop or floating legacy fittings.
- `src/tokyo-shop-detail-geometry.ts`: six real procedural models, High/Ultra and Medium; retain their proportions and distinctive silhouettes while matching the concept sheets much more closely. `src/tokyo-shop-lettering.ts` contains valid Japanese text geometry.
- `src/tokyo-shops.ts`: reuse the same pool and materials; replace interim geometry with Blender-authored GLB nodes named `shop_detail_konbini`, `shop_detail_pharmacy`, `shop_detail_kissaten`, `shop_detail_greengrocer`, `shop_detail_bookshop`, `shop_detail_bakery`, plus their `_lod1` nodes. Update manifest and validation; never draw both procedural and Blender models on the same plot. Keep a reasonable fallback for missing assets and Low quality.
- `src/tokyo-yatai-plan.ts`: maintain suppression of incompatible legacy sockets; reintroduce a fitting only if the new model has a validated socket and clearance.
- `tests/tokyo-shop-variants.test.js`, `tests/tokyo-shops-browser.spec.js`: maintain and adapt regression checks to the delivered GLB. Inspect actual model shape, not just node count.
- The existing interim budgets and static distribution appear in the report. Preserve exact plot transforms; optimize via shared vertex-color/material geometry and instancing. Do not introduce a second scene hierarchy, texture download, or unbounded per-window lighting.

Blender is now the next phase. Retain the six independent editable model masters or extend the existing kit master/build script; export and integrate actual GLB assets, compare each concept image carefully, and perform real WebGL acceptance in both districts and mobile orientations. The interim models are deliberately simplified at driving scale: improve realistic window recesses, brick and tile, wood grain, signage, rain gutters, utility piping, the detailed interior visible behind the door, window-frame attachment, bakery external stair geometry/landings, and consistent sides/rear. Do not claim 100% fidelity without measured comparison.

## Goal

Implement (not just plan) a varied, believable Tokyo nighttime commercial streetscape. Make shop silhouettes, façade materials, light, height, width, setbacks, awnings, sign shapes, open/closed states and street furniture visibly distinct. Match the existing semi-realistic rainy-night art direction and the reference images. Implement the actual 3D assets in Blender and integrate them into the existing Three.js gameplay world. Do not use concept images as billboards, flat stand-ins, or replace the existing art direction.

## Required references — read before changing anything

Inspect the following checked-in files and actual images:
```text
docs/designs/3d-pipeline/track-profiles/tokyo/
├── 09-street-life-art-direction.md
├── street-life-manifest.md
├── road-infrastructure/README.md
└── street-details/
    ├── README.md
    ├── shopping-street.webp
    ├── storefront-kit.webp
    ├── station-underpass.webp
    ├── curb-utility-detail.webp
    ├── model-details/
    │   ├── README.md
    │   ├── storefront-street-closeups.webp
    │   └── izakaya-cutaway.webp
    └── shopping-street-variation/
        ├── README.md
        ├── prompts.md
        ├── implementation-prompt.md
        ├── threejs-implementation.md
        ├── threejs-shopfront-review.webp
        ├── station-front-shopping-street.webp
        ├── showa-shotengai-street.webp
        ├── railway-underpass-shopping-street.webp
        ├── shopfront-variation-model-sheet.webp
        └── shopfront-details/
            ├── README.md
            ├── prompts.md
            ├── konbini-detail.webp
            ├── pharmacy-detail.webp
            ├── kissaten-detail.webp
            ├── greengrocer-detail.webp
            ├── bookshop-detail.webp
            └── bakery-detail.webp
```

View the images at full size and compare to actual game screenshots. If a reference contains implausible construction or incorrect Japanese labels, correct it using architectural and Japanese-language verification rather than tracing its errors. The concept art is not a measured engineering drawing.

## 1. Audit before implementation

Read the root `AGENTS.md`, `CLAUDE.md`, relevant `.claude/rules/` and `TODO.md`. Inspect the current implementation, focusing on:
- `assets-src/tokyo-shops/tokyo-shops.blend`, `assets-src/tokyo-shops/build.py`, existing Blender builders and exports.
- `src/tokyo-shops-manifest.ts`, `src/tokyo-shops-plan.ts`, `src/tokyo-shops.ts`, `src/tokyo-shop-fallback.ts`, `src/tokyo-layout.ts`, `src/tokyo-street-infra-plan.ts`, `src/tokyo-rail-line.js`, `src/tokyo-rail-bridge.ts`.
- `public/models/tokyo-shops/tokyo-shops.glb`, existing manifest and asset validation/export scripts.
- Existing Tokyo shop/yatai/street/road/rail tests and the latest HEAD CI. Record before screenshots, existing model limits, real shop and plot distribution, and frame/draw-call baselines. Inspect the actual track frames before selecting placement coordinates.

Preserve existing working izakaya, ramen, soba, shutter, police box, arcade canopy, yatai, bus, taxi, train/rail, road marking, collisions and reset behavior. Improve only the commercial scene and necessary shared supporting changes.

## 2. Model all variants in Blender

Use Blender as the canonical 3D modeling tool. Create editable .blend geometry (or extend the current Blender builder to regenerate it deterministically), not generated flat images masquerading as models. Each building must have coherent front/side/back, foundation, roof, gutters, wall thickness, window recess, frames, glass/cabinet planes, canopy supports and attachments. Reuse common geometry and materials; model the details that are visible from the racing camera.

Build or refine six distinguishable shopfront families:
- Konbini: modern three-story flat-roof, blue/white generic fascia, glass entrance, recessed shelves/fridges and utility equipment.
- Pharmacy: tiled two-story façade, white/blue sign, canopy, display and shelving; use correct 薬局.
- Kissaten: dark brick, arched upper windows, timber door, warm recessed coffee counter; sign 珈琲 or 喫茶.
- Greengrocer: traditional timber, dark tiled roof, green fabric awning, produce crates and display shelves; sign 八百屋.
- Used books: weathered façade, corrugated canopy, partly shut steel shutter, racks and books; sign 古本.
- Bakery: mixed-use corner building, reddish canopy, glass bread display, terrace, balconies and exterior stair/landing; sign パン.

Retain recognizable silhouette and proportions from the new individual detail sheets. Use variety within each family (e.g. shared roof/window/awning options and varied facade colors) without duplicating entire assets. Use high-detail geometry only when justified by visible gameplay scale, not unnecessary interiors behind opaque surfaces. Check no z-fighting, floating geometry, intersecting signage or props, inverted normals, invalid UVs, or bad scale/pivots. Japanese signage must be correct and legible, without real corporate logos. Do not force all shops to glow red or add ubiquitous lanterns; vary lighting by business type and open/closed state.

Expand underpass bays using appropriate shops/repair kiosk/shutter units only where actual rail support spacing and ground allow it. Do not alter track or rail structure to match concept art. Existing arcade canopies and structural supports must stay outside racing clearance.

## 3. Distribution, density and spatial composition

Current shop zones in `src/tokyo-shops-plan.ts`: 540–880 m and 4620–5300 m. Verify latest actual plan. Suggested design, subject to actual track geometry:
- 0.540–0.880 km: traditional Showa-style neighborhood; compact small independent businesses, warm lights, staggered rooflines, occasional shuttered shops. Keep existing police box and yatai.
- 4.620–5.300 km: station-front mixed modern retail; varying two- to four-story buildings, larger glass fronts, cool-white and amber lights, recessed entrances, intermittent alley gaps. Add underpass businesses only at valid bays/sidewalk plots.
- Residential/transition areas: sparse shop clusters and corner stores only when suitable; do not blanket every meter with commerce.
- Dense zones: cluster storefronts along valid existing plots, with subtle height/width and setback changes, occasional alley/passage or closed storefront. Break repetitive façade rhythm. Aim for visibly dense urban character without filling road or pedestrian space.

Calculate actual candidate plot count, valid footprints, occupied plots per 100 m, mix of business types, consecutive repeat count, gaps between clusters and left/right distribution. Compare before/after; choose density based on measured land availability rather than blindly imposing a universal percentage. Use deterministic seeded or authored placement, not per-frame random generation. Avoid adjacent repeat of identical complete storefront whenever alternatives fit. Avoid mirrored left/right repetitive sequences. Conserve cross streets, sightlines, tactile paving, sidewalk, utilities, entrances, drainage and clearance for cars, buses, taxis, rail and shortcut branches. Fixtures should attach to a wall or stand on their intended ground. Never place shops, staircases or props on racing lanes, sidewalks' required clear path, or inside station/rail supports.

## 4. Runtime integration and performance

Use existing shop asset/placement system; avoid a parallel system or excessive abstraction. Export the actual Blender results to GLB through the existing pipeline, update manifest hashes, names, bounds, LODs and budget validation. Use the existing Meshopt compression, shared material atlas, instancing/static batching, cached asset loads, low-cost emissive lighting, per-distance culling and proper disposal. High/Ultra should retain meaningful details, Medium simplified geometry, Low existing procedural fallback. Do not add individual dynamic lights to every window, continuous timers, duplicate materials or pointless draw calls. Compare baseline and final render budgets before declaring improvement. Do not increase runtime asset limits without documented measured need; reduce geometry/material cost first.

Confirm applicable commands in package.json and scripts (do not assume a tool is installed). Existing manifest documents the Blender build and export/optimization/check commands. Preserve master .blend and deterministic build scripts; commit only needed production assets and documentation. Reference images stay under docs, not public runtime textures.

## 5. TDD and acceptance

Follow Red → Green → Refactor for placement, node/manifest, repeat/density/clearance, fallback and LOD regressions. Add tests for shop families, model bounds, stable distribution, valid occupied plots, no unintended intersections, correct sign/attachment placement, and existing Tokyo features. Run relevant tests, module-size checks, typecheck, build, full unit suite and exact-HEAD browser CI as applicable. Do not weaken unrelated existing assertions.
- Capture comparable before/after actual game screenshots at several valid stations in both commercial zones, from racing camera and close-up, in High and Ultra; also verify Low and Medium, desktop and mobile portrait/landscape, day/night weather if supported.
- Check visibility from racing speed, no clipping, no repeated rows, no z-fighting/floating, readable light contrast, no collision regressions or occupied lane/sidewalk.
- Record draw calls, triangle counts, asset transfer size, memory/geometry lifecycle and frame-time evidence where available. Inspect scene transitions and re-entry; do not claim mobile thermal acceptance without real device evidence.
- Update the root TODO.md and local reference index only after each verified stage; keep any manual/device/CI items genuinely open. Provide GitHub commit(s), paths to actual Blender masters/GLBs, new tests and screenshot evidence. Do not report concept reference generation as completed 3D implementation.

Work incrementally and continue until all feasible implementation tasks are done. Commit verified changes only to `feature/track-reference-paths`; do not modify other branches.
