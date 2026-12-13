# Station street kit

Standalone props for the Tokyo Afterdark rail approaches. Each named root has an identity transform and a ground-centre pivot. In Blender the street faces −Y and up is +Z. In the GLB the street faces +Z and up is +Y. On the canopy the low stair tread is the street side, and on the kiosk it is the counter. Both sides of the pylon carry wayfinding. Bounds are in glTF XYZ metres, including eaves, aprons and signage.

| Root | Minimum XYZ (m) | Maximum XYZ (m) | Triangles | Material draws |
| --- | --- | --- | ---: | ---: |
| `station_stair_canopy` | −2.2500, 0, −2.6031 | 2.2500, 3.5110, 2.6210 | 960 | 3 |
| `station_kiosk` | −2.0750, 0, −1.1500 | 2.0750, 3.0949, 1.7500 | 1,472 | 3 |
| `station_wayfinding_pylon` | −0.5250, 0, −0.3400 | 0.5250, 2.6600, 0.3400 | 736 | 2 |

The combined GLB is 48,532 bytes and uses `EXT_meshopt_compression`. Each prop has one mesh in the Blender master with up to three material groups. All surfaces use vertex colours or material values. The runtime file contains zero textures, lights, cameras or animations. `bounds.json` holds machine-readable bounds, budgets and SHA-256 hashes. The original placement preview uses its own lighting at 1.35 m camera height and predates the current detail pass.

## Source and licensing

Original geometry, signage and materials created for Skyline Rush using the repository's Tokyo `Piece` geometry builder and Neon Oldtown lantern profile. The four existing ImageGen Tokyo Afterdark concepts informed the street palette and silhouettes. Their pixels were used for visual reference only and are absent from the master, export and render. There are no third-party assets or attribution requirements for the asset content. The work is contributed under the repository's existing terms, with no additional license grant in this handoff.

## Rebuild and check

From the repository root, with Blender 5.2.3 LTS and the pinned glTF Transform 4.5.1 installed:

```sh
bash assets-src/tokyo-station-street/build.sh
node assets-src/tokyo-station-street/check.mjs
node --test tests/module-size.test.js tests/prop-reuse.test.js tests/tokyo-kit.test.js
```

Set `BLENDER_BIN` or `GLTF_TRANSFORM_BIN` if using binaries installed outside their default paths. The build checks closed manifold topology, face orientation, loose vertices, degenerate faces and ground contact before export. The Three.js check decodes the delivered Meshopt geometry and checks names, pivots, bounds, material slots and budgets. The driver-height preview is `driver-height.png`. Game placement and in-game review belong to the integration branch.
