# AR_TokyoShops

- ASSET — AR_TokyoShops, six Tokyo Afterdark commercial street modules and one neighbourhood Koban.
- CATEGORY — Architecture, modular two-storey frontage kit and open arcade canopy.
- VIEWS — `ref/storefront-kit.png` presents four front elevations (estimated 0° / 0° / long lens, about 93% of each panel vertically) and four three-quarter views (about 32° / 8° / 45 mm). The feet rest near the bottom of each panel. `ref/shopping-street.png` and `ref/neighborhood-street-life.png` are perspective night concepts (about 20–30° / 0–5° / 30 mm), with the kerb near mid-frame. They guide roof shape, framing and relative brightness.
- SCALE — metres, ground-centred, Blender Z up and front −Y. Use a 2.1 m door and fit the measured legacy plot. The inferred shell is 7.6 m wide, 5.34 m deep, 6.65 m tall, with 1.16 m maximum canopy projection from the front wall.
- PROPORTIONS — visual targets from the storefront sheet include door height ≈ ⅓ of total, street storey ≈ ½, upper glazing ≈ ¼ height and ≈ ⅔ width, main roof ≈ ⅛ height, roof overhang ≈ 1/25 width per side, fascia ≈ 1/12 height, shutter ≈ ⅔ width, konbini glazing ≈ ¾ width and shop trim ≈ 1/50 width. These are proportions of illustrative views. Legacy plot clearance governs dimensions.
- PARTS — ground plinth, shell, roof, upper window and grille, street awning, fascia or sign, framed doorway and glazing or shutter; arcade posts, curved roof, fascia and lights. All parts are rigid and static. Door and shutter are set dressing. Each exported piece has a ground pivot and one mesh child, with two material primitives.
- SILHOUETTE — low gable with eaves, a projecting street awning, broad shop glazing or shutter, and an open curved canopy on arcade plots.
- MATERIALS — dark tiled or painted sheet roof, plaster/concrete walls, warm wooden frames, dark/amber opaque glazing, cool shutter steel, amber fixtures and white/green konbini fascia. Vertex colour only, with lit structure and one shared glow material.
- ARTICULATION — static. The ground pivot, replacement pose and shared-prop attachment data are the assembly interface.
- INFERRED — rear elevations, depth, roof pitch, alley canopy dimensions and off-axis details follow the measured plot and Japanese low-rise storefront references. The views have no calibrated matte or measured lens. Glass silhouettes are facade surfaces. Lanterns, noren, vending machines, AC units, plants and menu boards are listed as attachment points for the companion kit.
- TARGET — Three.js Tokyo race from a road-level chase camera, approximately 60–150 px at nearby viewing distances. Meshopt GLB, 520 triangles per High/Ultra piece, 148 per Medium piece, two materials and zero textures. Low uses the procedural fallback.

The original Koban replaces the existing left-side plot at 655 m, just past the first side-street opening. Its single-storey shell is 5.1 × 4.2 × 3.03 m including the roof, with a 交番 sign and a lit entrance. The konbini's original 24h sign and two refrigerator silhouettes use the same baked glazing and shared shop materials. Koban costs 178 triangles in High/Ultra and 148 in Medium. Konbini costs 428 and 144 respectively. Both pieces use two primitives per LOD.

Low and missing-kit races use a compact procedural Koban on the same plot. It has a 交番 sign made of mesh strokes and an illuminated entrance in two geometry batches totaling 96 triangles. It requires no model or texture downloads.

## TOK-IZAKAYA-01 storefront refinement

The izakaya keeps the same two-storey plot and ground-centred pivot. The ground-level shell is open at the street. A shallow room, with a bar about 1.54 m behind the front wall and a back partition 3.30 m behind it, gives the entry and lattice real sightlines. High adds two staggered tile courses, rafters, a gutter and downpipe, timber lattice, menu easel, stools, bottle shelves and a pendant. Medium retains the opening, set-back counter and warm interior, and simplifies the awning and lattice. The upper window keeps opaque lit backing. The ground-floor panels are open lattice and framed openings so the seating remains visible without transparent draw ordering.

The paper lanterns and navy noren attach through the vendor kit on their existing shop sockets. The storefront mesh owns the brackets and timber. No fixtures, transparent materials, textures or point lights are added to the shop kit. The review fixture composition uses the vendor GLB and the same socket coordinates as the game.

Rebuild from the repository root with `"$BLENDER_BIN" --background --factory-startup --python-exit-code 1 --python assets-src/tokyo-shops/build.py`, then `node scripts/assets/export-glb.mjs tokyo-shops`, `node scripts/assets/optimize-glb.mjs tokyo-shops` and `node scripts/assets/check-glb.mjs tokyo-shops`. Add `-- --output /path/to/candidate.blend` to the Blender command for a separate candidate master. Use `node assets-src/tokyo-shops/review-izakaya.mjs <shops.glb> <output-dir> [<vendors.glb>]` for reproducible isolated Chrome WebGL geometry reviews. Use `node --test tests/tokyo-shops-fidelity.test.js` for the decoded mesh checks. Set `TOKYO_SHOPS_BASELINE` to the baseline GLB to compare the seven legacy pieces at both LODs.

## Blender shopping street variants

The same master now contains six additional ground pivots and their Medium siblings. The builders share window frames, interiors, awning brackets, rails, foundations and utility details. Each family uses its own shell proportions, frontage and palette. Editable meshes contain two material slots. Window and cabinet treatments use solid and emissive vertex colour, with open sightlines into the shops and zero runtime textures. Signs use the Noto Sans CJK Regular outlines bundled with Blender 5.2.3. Blender front −Y maps to GLB street-facing +Z.

The maximum envelope for the six pieces is X ±4.2 m, GLB Z −2.9 to +3.6 m, height 8.5 m. High and Ultra use up to 3,400 triangles per piece (2,600 before the reference pass). Medium uses up to 1,300 (was 1,000), with simplified tiles, shelf stock, fittings and stair profiles. The existing legacy pieces retain their 520/148 budgets. The full Meshopt pack is capped at 27,000 triangles and 340,000 bytes (was 21,000 and 290,000). That covers the measured 26,722 triangles and 334,396 bytes with a small margin.

Run the existing rebuild steps above and pass `--promote` to `check-glb.mjs` for delivery. Rebuilding a second master and independently exporting it produced a byte-identical raw GLB. The reference-by-reference changes and Chrome scenes are recorded in the [storefront review](../../docs/designs/3d-pipeline/track-profiles/tokyo/street-details/shopping-street-variation/README.md#blender-店面與遊戲驗證).

The six individual reference sheets drive the second detail pass in `shopfronts.py` and `shopfront_traditional.py`. The modern doors and pastry case indicate glazing with metal frames, lit edges and a view into the building. High has recessed side window jambs on the konbini, pharmacy and kissaten, and tapered roof ribs formed as one skin on the pitched shops. Medium keeps the storefront fixtures and simplifies small fittings, roof ridges and stair rails. The unmeasured rear elevations follow the shared building shell and utility doors. The build culls fully concealed faces only on the six detail variants to fit the same pack budget.

The third pass closes the remaining gaps against the six reference sheets. Sign lettering fills at least 70% of each board's height, and the boards that are lit in the references use the glow material. `shopfront_fixtures.py` adds:

- the pharmacy and kissaten goosenecks and the kissaten wall lantern;
- the hanging bulbs over the greengrocer's produce;
- the bakery landing lamps;
- rooftop condensers and downpipes.

All of them are geometry and emissive vertex colour, with no point lights. The walls use flush vertex-colour tiles and seam geometry, never layered faces (`shopfront_cafe_grocer.py`, `shopfront_concrete.py`):

- kissaten: brick over tile;
- pharmacy: white tile;
- greengrocer: lattice and boards;
- bookshop: stained concrete with ivy;
- konbini: dark panels.

The bookshop has a flat roof with a parapet and eave (`shopfront_bookshop.py`). The bakery has four storeys, a rounded corner, a rooftop railing and an antenna (`shopfront_bakery.py`). Medium keeps the signs, main lamps and silhouettes, and drops the wall seams and small fixtures. The pack keeps two materials and zero textures.
