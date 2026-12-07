# 東京夜行 · Tokyo Afterdark environment brief

Use the four [production concepts](../../docs/designs/3d-pipeline/track-profiles/tokyo/neighborhood-references.md) for composition, silhouette and material relationships. Use the
game's measured route frames for dimensions. The concepts compress the 10 km route and use independent
perspective cameras, so apparent distances and storefront widths are inferred.

| Reference | Review view | Forms and dimensions |
| --- | --- | --- |
| Aerial | Orthographic route overview and oblique clay blockout | 24 m road, 10 km start to finish, with a visible continuation; four districts in driving order |
| Crossing | Oblique sidewalk view at 684 m | Edges at ±12 m, four lanes and zebra paint. Two-storey shop and house fronts line both sides, with setbacks for the mid-rise blocks and side street openings. |
| Construction | Elevated approach at 3,770 m | S from 3,120 to 3,640 m, followed by a 180° return from 3,730 to 4,590 m. Zinc cladding, amber lights, cranes and service sheds mark the inner worksite. |
| Rail and station | Level approach at 4,841 m and station walk at 4,790 m | Low piers stand beyond the shoulders. The steel deck, jade-trimmed train, stairs, kiosk and bikes frame the 4,880–5,300 m driving envelope. |
| Tower | Chase view from the S-bend exit at 3.58 km toward the outer plaza at 4.02 km | Taper from splayed red legs to an amber observation deck and a narrow mast; tower center sits 130 m left of the driving line |
| Finish | Chase view of the final boulevard and gantry | Keep the continuation visible through the gate |

## Route and saved data

- Finite track remains 10,000 m. Both shortcuts and both Hyperdrive sections retain their distances and rules. The rail underpass keeps its constant bearing and grade.
- The scenery refresh keeps the current World Tour, Endless, Event Lab, Daily and Cup layout identifiers. Existing records and ghosts remain readable.
- Primary curves, shoulders, minimaps, prop placement and run-out share the live World Tour road frame. Use metres, Z-up in Blender, and the existing GLB export axis conversion. Review with clay before materials.

## Surface, light and delivery

- Warm shop windows and muted concrete frame the crossing. Amber work lights mark the construction island, and the vermilion tower and its warm balcony light mark the midcourse plaza before the rail underpass. Restrained cyan street accents lead into the finish boulevard.
- The editable Blender night scene reads the Three.js placements and pavement mesh. Match the reference images with original roof forms, shop fascias, planted curbs and a cool wet road with local amber highlights.
- Reuse the existing CC0 asphalt where it fits the continuous World Tour UVs. Low quality and failed assets use the existing lightweight renderer. Validate GLB count, draw budget, clipping and shader warmup with the shared look workflow.

## Tower

`tower()` in `tower.py` works in real metres above the plaza and scales them by 163/333, so the 333 m tower
fills the piece's unchanged 167 m height on its 4 m plaza; `tests/tokyo-tower-house.test.js` measures the shipped GLB.

| Feature | Value used | Source |
| --- | --- | --- |
| Height, Main Deck (two floors), Top Deck, FootTown under the legs | 333 m, 150 m, 250 m | Operator, https://en.tokyotower.co.jp/facts/ |
| Night look: warm orange floodlit steel, white-lit decks | "Tower wash" steel, amber deck glazing | Operator, https://en.tokyotower.co.jp/lightup/ |
| Floodlight: lamp banks at the plinth, over the arches (40 m), at each paint band's foot (93, 160, 199 m) and on both deck roofs (131, 232 m); each section glows from its bank and fades upward | `floodlight()` bakes it per corner into COLOR_0 of the "Tower wash" faces (`BANKS`, `REACH`, `LIT`); the runtime draws it unlit with `vertexColors` (`src/tokyo-scenery.ts` `light`): no light, texture or draw added | Bank heights and falloff INFERRED from night photographs in the track-profile references |
| Structure: four-chord box-truss legs, two braced bays per face about a centre post, spandrel straps over the arch portals, deck roof plant, mast work platforms | detailed model only; the far model keeps three chords and single bays | INFERRED from the track-profile reference images |
| Leg spacing 88 m, decks at about 120 m and 223.5 m above the ground, mast from 252.65 m, legs arched below 40 m, white and international-orange bands | as listed | https://ja.wikipedia.org/wiki/東京タワー (not an operator source) |
| Concave leg curve (`44 * exp(-h / 98.5)`), band heights, deck widths, FootTown and lift-shaft sizes, crown rings, mast taper | fitted by eye | INFERRED from the track-profile reference images |

The far LOD keeps every band boundary and deck, with every other lattice joint. No operator logo or signage is modelled.

## Houses and shops

`frontage()` in `neighborhood.py`: tiled roofs oversail plaster gable walls, with a front gutter and downpipe; the
gable house carries an upper-floor balcony and its air-conditioner condenser, the hip house a ground condenser, the
shop a wall-mounted one; the house door has its own bay. Footprints, anchors and draw counts are unchanged; Medium
keeps the roof and balcony slab and drops the trim. All details follow the neighbourhood reference images; none
copies a real shop.
