# 東京夜行 — Street-life scenery and animation art direction

## Existing references (source of truth)
- [01 aerial](01-aerial-overview.webp), [02 scramble crossing](02-scramble-crossing.webp), [03 construction S-bends](03-construction-s-bends.webp), [04 elevated rail underpass](04-flat-rail-underpass.webp), [05 tower sprint](05-tower-sprint.webp).
- [Tokyo 3D look plan](../../phases/task-8e-tokyo-afterdark.md).
- Preserve the game's existing semi-realistic, cinematic rainy-night 3D presentation: charcoal asphalt, blue/cyan and magenta urban neon, amber practical lamps, deep perspective, wet reflective surfaces, clean racing visibility. Concept work should harmonize with these frames rather than becoming anime or flat illustration.
- Only use original artwork/geometry. Existing track layout, race hazards and collisions must not change for decorative assets.

## New scenery kit (concept targets; not yet modelled or integrated)

| Asset ID | Appearance and context | Motion (where appropriate) | Placement and gameplay |
| --- | --- | --- | --- |
| TOK-BUS-01 | Tokyo city-route bus, accurate boxy modern proportions, white and deep green livery, Japanese route display, warm lit passenger cabin, realistic wheels | Wheel turning, restrained suspension and turn signals; countdown-visible when in frame | Parallel side street or distant cross traffic only; do not become a road obstacle |
| TOK-YATAI-01 | Yatai ramen stall with red noren, lanterns, steel cooking counter, stools and Japanese signs | Warm lantern swing, subtle steam curls | Under sheltered side street; away from racing lane |
| TOK-YATAI-02 | Oden / yakitori night stall, low canopy, food displays and warm practical lights | Steam and gentle fabric movement | Small side alley, sparse density |
| TOK-TAXI-01 | Compact Japanese taxi silhouette with illuminated roof sign | Distant slow-moving background motion | Side road / static park bays |
| TOK-VEND-01 | White drinks vending machine, drink grid and small lightbox | Low-amplitude emissive variation only | Sidewalk against façades |
| TOK-IZAKAYA-01 | Narrow izakaya frontage with timber slats, red paper lanterns, noren curtains | Lantern and curtain breeze | Secondary road frontage, outside sight-line to racing apex |
| TOK-KOBAN-01 | Neighbourhood police box with street signage and illuminated entrance | Static | Small intersection anchor |
| TOK-RAIL-01 | Existing elevated train, Japanese commuter-car colour stripe and window rhythm | Continuous loop visible from start countdown | Keep rail elevation and collision rules unchanged |
| TOK-STREET-01 | Pedestrian crossings, traffic lights, overhead cables, narrow bollards, tactile paving | Signal state cycle in background | Preserve player-visible racing signals |
| TOK-CONBINI-01 | 24h convenience-store glass frontage, restrained signage, refrigerator silhouettes | Soft light flicker only | Far sidewalk; avoid real brand logos |

## Art prompts — scenes for original high-resolution reference renders

1. **Bus at the scramble crossing:** Three-quarter rear view of a realistic Tokyo city bus beside a crowded neon Shibuya-inspired intersection at night, wet asphalt and physically plausible reflection, restrained emerald-and-white bus paint, broad windows glowing warm gold, towering cyan/magenta signs, realistic Japanese streetscape, strong cinematic racing-game perspective, coherent with 02-scramble-crossing.webp, no fantasy vehicle, no manga.
2. **Ramen night-market alley:** Medium-wide street-level view of a traditional ramen yatai and nearby oden stall down a narrow Tokyo alley, red noren and orange lanterns, steaming pots and umbrella silhouettes, puddles reflecting bright city glow, same 3D racing-game semi-realistic rainy-night lighting, coherent with 03-construction-s-bends.webp.
3. **Transit underpass:** Japanese commuter train moving above the straight elevated rail structure, white-and-green municipal bus parked in an adjacent safe side street, amber sodium lamps below, wet concrete and legible road edges, coherent with 04-flat-rail-underpass.webp.
4. **Tokyo street-life asset board:** Orthographic front, side and 3/4 studies of city bus, ramen cart, oden/yakitori cart, taxi, vending machine and izakaya shopfront, physically consistent dimensions, nighttime materials, clean neutral background for 3D modelling reference.

## Motion shot design (concepts, not finished clips)

- **Bus approach:** 6–8 s smooth roadside tracking; bus drives only on side street, windows and destination LED steady. Loop seam on locked camera if used as a billboard.
- **Yatai ambience:** 6–8 s locked camera; steam, lanterns, tiny fabric movement, no exaggerated particle plume.
- **Elevated railway:** 6–8 s steady frame; train passes over lit underpass without entering road, seamlessly repeatable.
- **Tokyo establishing view:** camera glides past crosswalk, vending machines, small stalls and bus toward distant tower; this is showcase/video only, not a substitute for runtime 3D assets.

## Production rules

- Masters: original 3D meshes (GLB with low/high LOD); texture atlases exported WebP/AVIF where supported. Concept artwork WebP, not used as an in-game geometry replacement.
- Keep mesh count, materials, draw calls and dynamic lights bounded; prefer instances, baked emissives, shared materials, atlas UVs, cached resources and distance LOD.
- No persistent runtime video for incidental street furniture: animate cheap geometry and shader parameters; use video only for a non-interactive showcase if desired.
- Countdown animation is visible from frame one; physics, racing timer and player inputs still wait for GO.
- Avoid collision changes, lane occlusion, pop-in, frame-time spikes and excessive bloom on mobile.
- Confirm road-distance placement, wind, fog and lighting against existing course via real WebGL captures before release.
- Record provenance, asset dimensions, budget evidence, and preview references in a future manifest. This document by itself does **not** claim asset generation, game integration or CI validation.
