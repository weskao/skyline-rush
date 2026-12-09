# Canyon Skyway scenery kit

Rebuild from the repository root:

```sh
blender --background --python-exit-code 1 --python assets-src/track-atlas-canyon/build.py
```

Blender generates the editable master beside this README and the runtime GLB under `public/models/track-atlas-canyon/`. The master displays the meshes side by side; the GLB exports each mesh at its own identity origin. The meshes are standalone roadside dressing, not replacements for the road, jump, landing or existing colliders. The model's visible face looks toward +Z in glTF.

| Node | Atlas panel | Triangles | Bounds X × Y × Z (m) |
| --- | --- | ---: | --- |
| `station_0` | Red sandstone, talus and Jersey barriers | 2,440 | 15.26 × 7.18 × 6.88 |
| `station_1` | Fractured bridge deck remnant, girders, bearing and pier | 348 | 11.73 × 5.43 × 3.76 |
| `station_2` | Hairpin chevron sign, barrier ends and drain grate | 1,008 | 11.84 × 2.39 × 2.74 |
| `station_3` | Stratified mesa columns and talus | 1,980 | 14.70 × 9.48 × 6.63 |

Each node is one opaque vertex-colored primitive. The four nodes share one untextured PBR material. `mesh_tools.py` is also used by the Aurora Pass kit.
