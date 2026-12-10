# tokyo-yatai: street vendors and local props (Tokyo Afterdark)

ASSET      PR_ kit `tokyo-yatai`: two stalls (ramen, oden) with far nodes, twelve shared small species
CATEGORY   prop, modular kit (static, no rig)
VIEWS      `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/closeup-yatai.png` (stall close-up, perspective),
           `.../street-details/curb-utility-detail.png` (vending, AC units, plants, perspective),
           `.../neighborhood-yatai-stalls.png` (stalls along the pavement, perspective). Concepts: silhouette and detail only.
SCALE      street scale, 1 unit = 1 m: stall 3.9 x 2.5 m footprint and 2.3 to 2.65 m tall under its canopy, vending machine
           1.83 m, lantern 0.4 m, noren 1.9 m wide. Measured on the shipped GLB by `tests/tokyo-yatai-glb.test.js`.
SILHOUETTE ramen: wide counter, deep red canopy with a hanging lantern row and a chimney; oden: shallower counter, flat
           awning, steam pot. Vending machines read by the lit front; lanterns by the swung round shapes.
MATERIALS  four shared kit materials, no new texture or shader program: Street structure (painted timber and metal),
           Amber fixtures (lamp glass), Cyan signage, Vermilion light (lantern paper).
TARGET     glTF, meshopt, 4,500 triangles and 90,000 bytes budget (82,192 bytes, 3,514 triangles, 30 draws).
           Pipeline: `build.py` -> `tokyo-yatai.blend` -> `export-glb` -> `optimize-glb` -> `check-glb --promote`.

## Inferred (not shown by the references)

- The back of every stall and vending machine; the references show fronts and one three-quarter view.
- Which side of the road a stall faces: the plan turns stalls toward the road from either pavement.
- The wall plane of a street house (3.43 m from its origin) and the 2.6 m porch line, read from the kit footprints,
  not from a reference. Wall props hang on the resolved layout's houses, so a moved house carries them.

## "Texture-based detail" is vertex colour

The brief asked for texture-based detail on shared materials. The kit ships `textureMaxPx: 0`: detail is baked into corner
colours (COLOR_0) on the four shared materials, as the other Tokyo kit pieces do, so no texture is fetched and no program is
added. Lamp materials are drawn unlit at runtime with `vertexColors` on so the baked shade survives.

## Not covered

Low tier loads no kit GLB (3d-asset-pipeline item 13), so Low shows no stalls. Props are non-solid dressing on the pavement
(15.1 to 16.1 m from the centre line, outside the car's 11.05 m reach), like the streamed `vending` prop.
