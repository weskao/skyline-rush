# tokyo-yatai: street vendors and local props (Tokyo Afterdark)

ASSET      PR_ kit `tokyo-yatai`: two stalls (ramen, oden) with far nodes, twelve shared small species
CATEGORY   prop, modular kit (static, no rig)
VIEWS      `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/closeup-yatai.webp` (stall close-up, perspective),
           `.../street-details/curb-utility-detail.webp` (vending, AC units, plants, perspective),
           `.../neighborhood-yatai-stalls.webp` (stalls along the pavement, perspective). Concepts: silhouette and detail only.
SCALE      street scale, 1 unit = 1 m: stall 3.9 x 2.5 m footprint and 2.3 to 2.65 m tall under its canopy, vending machine
           1.83 m, lantern 0.4 m, noren 1.9 m wide. Measured on the shipped GLB by `tests/tokyo-yatai-glb.test.js`.
SILHOUETTE ramen: cream gabled canvas, four red ラーメン panels, two red lanterns, open steel worktop,
           side plank walls, spoked running gear and four square stools. Oden: smaller timber roof and glazed warmer.
           Vending machines read by the lit front; lanterns by the swung round shapes.
MATERIALS  Street structure, Brushed stainless steel (ramen), Amber fixtures, Cyan signage, Display glazing (oden)
           and Lantern paper. The warm wash on the ramen backsplash is vertex colour, with one shared emissive strip.
TARGET     Meshopt glTF within 4,500 triangles and 90,000 bytes (4,494 triangles, 79,508 bytes, no texture fetches).
           Pipeline: `build.py` -> `tokyo-yatai.blend` -> `export-glb` -> `optimize-glb` -> `check-glb --promote`.

## Red paper lanterns

The ramen, oden, izakaya, and generic hanging lanterns share saturated red paper and red emission.
The detailed shells use deeper red on the shoulders and dark collars. The izakaya lantern uses the
traditional vertical 「居酒屋」 inscription, with broad near-black strokes across the street-facing
paper. See [the Japanese lantern maker's example](https://www.spgoods-oroshi.com/communication/article/?p=1725).
Procedural vendor lanterns match the detailed models' red paper and glow.

## Inferred (not shown by the references)

- The ramen lower cabinet opens from the cook side so the street face keeps its steel apron. The back of the vending machines is inferred from the side views.
- Which side of the road a stall faces: the plan turns stalls toward the road from either pavement.
- The wall plane of a street house (3.43 m from its origin) and the 2.6 m porch line, read from the kit footprints,
  not from a reference. Wall props hang on the resolved layout's houses, so a moved house carries them.

## "Texture-based detail" is vertex colour

The brief asked for texture-based detail on shared materials. The kit ships `textureMaxPx: 0`: detail is baked into corner
colours (COLOR_0) on shared materials, as the other Tokyo kit pieces do, so no texture is fetched and no program is
added. Lamp materials are drawn unlit at runtime with `vertexColors` on so the baked shade survives.

## Low quality and collision

Low uses procedural stalls without loading the vendor kit GLB. Props are non-solid dressing on the pavement
(15.1 to 16.1 m from the centre line, outside the car's 11.05 m reach), like the streamed `vending` prop.
