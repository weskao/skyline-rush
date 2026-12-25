# Implementation handoff — Skyline Rush / 東京夜行 (Tokyo Afterdark)

## Scope and branch

Repository: https://github.com/weskao/skyline-rush
Branch: `feature/track-reference-paths` ONLY. Fetch the latest branch head before starting. Do not overwrite unrelated work, force-push, open a PR, merge, deploy or write to another branch. Coordinate file ownership if several AI workers are executing concurrently.

Your task is to **implement and visually refine the existing ramen yatai, oden yatai and izakaya 3D assets and integrate them into the actual Tokyo Afterdark race scene**, not merely generate concept art, describe a plan or write a new TODO. Aim for the closest feasible visual match to the supplied reference images, including all visible exterior and interior details, while preserving the existing art style, scale, performance, collision behavior and race route. Audit present assets first and repair every material discrepancy within this scope; retain correctly implemented components. Do not claim perfect fidelity without evidence.

## Mandatory visual references (repository-root-relative paths)

Open the actual images at full size, not just their filenames or descriptions. The original sheets establish appearance; the complementary sheets clarify construction and visible interior. Treat generated dimensions, text and cutaway geometry as conceptual, not engineering drawings.

- `docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-street-life.webp` — original street mood.
- `docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-yatai-stalls.webp` — original stall identities and composition.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/closeup-yatai.webp` — stall details.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/storefront-kit.webp` — shop frontage and shared components.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/closeup-street-corner.webp` — roadside scale and contextual placement.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/izakaya-cutaway.webp` — facade, roof assembly, side section, interior and joinery.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/ramen-yatai-cutaway.webp` — original ramen cart front/rear and counter.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/ramen-yatai-underbody-exploded.webp` — added exploded cabinet, storage, frame and wheel detail.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/oden-yatai-cutaway.webp` — exploded cart, roof, glass warmer and axle.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/lantern-and-shop-kit.webp` — paper lantern cross-section, noren, timber lattice and wall lamps.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/storefront-street-closeups.webp` — rainy-night material/lighting target.
- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/model-details/sidewalk-road-section.webp` — context, curb, guardrails, drainage and pedestrian clearance.

Read `AGENTS.md`, `CLAUDE.md`, `TODO.md`, `docs/regression-first-workflow.md`, the model-details/README.md and prompts.md beside this handoff, and `docs/designs/3d-pipeline/track-profiles/tokyo/street-life-manifest.md` plus `docs/designs/3d-pipeline/track-profiles/tokyo/road-infrastructure/README.md`. Apply the project's 3D asset pipeline, prop reuse and performance rules.

## Work packages (can run in parallel with non-overlapping ownership)

### A — Existing ramen and oden kit

Own `assets-src/tokyo-yatai/` (including `tokyo-yatai.blend`, `build.py`, `stalls.py`, `species.py`, `asset-brief.md`), its export `public/models/tokyo-yatai/tokyo-yatai.glb`, and relevant yatai-specific tests. Keep TOK-YATAI-01 and TOK-YATAI-02 distinct. Inspect source and current rendered geometry from front, rear, both sides and 3/4.

- Ramen: cream fabric canopy and structural frame, red split noren reading ラーメン, ivory ribbed lanterns, metal counter and lower panels, stockpots, bowls, shallow shelves and cabinets, coherent cart underbody, spoked wheel/axle, supports, handles and stools.
- Oden: dark wood cart, low gabled roof, orange おでん lantern, framed transparent glass display, divided stainless warming pan, service counter, cabinet, stable legs and wheels. Model only believable visual components; no functional cooking system.
- Check all visible interior, underside and back-side omissions against reference; model visible geometry, shared details or normal-map detail as appropriate instead of copying the full concept sheet onto a plane. Keep original pivot, ground contact, bounds and mount transforms; reuse lantern components for B. Do not add unsupported interactable mechanics.

### B — Existing izakaya storefront

Own `assets-src/tokyo-shops/` (including `tokyo-shops.blend`, `build.py`, `asset-brief.md`), its export `public/models/tokyo-shops/tokyo-shops.glb` and shop-specific tests. Keep TOK-IZAKAYA-01 and other shop types compatible. Refine recognizable tiled awning, exposed rafters, rain gutter where appropriate, timber posts and joinery, vertical wooden lattice windows, framed entry, navy noren, red-orange 居酒屋 lanterns, menu board, material separation, warm interior counter, stools, shelving, bottle silhouettes and visible partitions. Provide convincing shallow interior depth seen through the openings, not a solid glowing facade. Fully model the parts visible from the racing camera and nearby viewpoints. Unseen rooms do not need geometry; do not invent a walkable shop, interior collision or gameplay. Coordinate reuse of lanterns/noren with A.

### C — Integration, placement and verification

Own shared runtime/planning files and shared TODO changes after A/B exports are ready. Inspect `src/tokyo-yatai.ts`, `src/tokyo-yatai-streamed.ts`, `src/tokyo-yatai-procedural.ts`, `src/tokyo-yatai-manifest.ts`, `src/tokyo-yatai-plan.ts`, `src/tokyo-yatai-steam.ts`, `src/tokyo-shops.ts`, `src/tokyo-shops-manifest.ts`, `src/tokyo-shops-plan.ts`, `src/tokyo-clearance.ts` and actual scene callers. Preserve scene lifecycle, loading fallback, placement, near-prop transforms and physical behavior. Keep stalls in plausible setbacks near existing commercial and station areas (review existing 637 m and 791 m positions rather than adding duplicates). Inspect the entire route, left-hand traffic, tactile paths, road clearances, curb and drainage; only change problematic adjacent details. No road/rail/vehicle physics redesign.

## Shared completion requirements

1. Before implementation, render the existing assets and record a reference-vs-current discrepancy list by asset, angle, component and priority. Verify current dimensions against the actual manifest and GLB, not the concept board. Preserve canonical asset IDs, orientation, grounded origin, colliders and measured bounding boxes unless explicitly justified and regression-tested.
2. Use test-first RED → GREEN → REFACTOR for observable changes (asset schemas, mesh/export bounds, LOD, material/mount contracts, placements, fallback and collision/clearance). Start with existing tests: `node --test tests/tokyo-yatai*.test.js tests/tokyo-shops*.test.js tests/tokyo-clearance.test.js tests/tokyo-roadside.test.js`. Add narrowly scoped tests for actual missing behavior; do not weaken existing assertions or snapshots merely to pass.
3. Update editable Blender masters and reproducible Python builders; use existing GLB/Meshopt workflow. Validate transforms, normals, UVs, materials, LODs, bounds, asset IDs and exported triangles. Follow existing budget policy (no arbitrary budget increases); use geometry detail only where visibly useful, shared materials/instancing and LOD/culling. Keep low-tier procedural fallbacks and asset disposal. Use restrained amber emissive lighting, no per-lantern expensive light; weathered timber, brushed steel, paper ribs, fabric roughness and restrained wet-surface reflections. Use existing steam effects rather than duplicate particles. Correct Japanese text; no commercial brands or generated pseudo-labels.
4. Render comparable before/after shots (front/rear, side, 3/4, close-up interior, player view; daylight diagnostic and rainy night, desktop and mobile low/medium/high/ultra where supported). Store actual model/game renders in existing review directories; do not use generated concept pictures as proof. Check door/window visibility, silhouette, text, material consistency, no floating/intersecting parts, clipping, transparency sorting, z-fighting, glare or obstruction. Verify performance with measured triangle/draw calls, frame time, loading and memory; record any actual device checks separately.
5. Run relevant browser tests (`tests/tokyo-yatai-browser.spec.js`, `tests/tokyo-shops-browser.spec.js`), full existing regression and `make verify` as applicable. Report actual commands/results and exact-commit CI quality-gate status. If a test or real device is unavailable, explicitly identify it as unverified; do not equate a model export with complete implementation.
6. Each worker reports changed files, rendered comparisons, dimensions/budgets and test evidence; one integration owner reconciles shared changes, updates the existing Tokyo refinement section of TODO.md without prematurely checking incomplete items, and commits to `feature/track-reference-paths` only. No other branches, PRs or force push.

If images and source differ, prioritize recognizable reference appearance inside the existing game's canonical scale, legibility and performance constraints. Document justified compromises and any still-missing visual portions rather than claiming 100% visual equivalence.
