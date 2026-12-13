# Tokyo street infrastructure kit

Static Japanese street hardware for Tokyo Afterdark. Each named root has an identity transform and its
pivot at ground contact. In Blender the street side faces −Y and up is +Z. In the GLB the street side faces
+Z and up is +Y. At yaw 0, the signal arm and the pedestrian heads point toward −X. Exact bounds,
triangles and draws for each node are in `bounds.json`.

| Node | Piece |
| --- | --- |
| `signal_mast` | Cantilever vehicle signal, 3-lamp horizontal head, pedestrian head, control box |
| `signal_mast_red`, `_amber`, `_green` | Vehicle lenses, drawn one at a time |
| `signal_mast_stop`, `_walk` | Pedestrian lenses on the mast, drawn one at a time |
| `ped_signal`, `ped_signal_stop`, `ped_signal_walk` | Stand-alone pedestrian signal and its lenses |
| `curve_mirror` | Orange convex traffic mirror |
| `utility_pole` | Concrete pole, crossarm, insulators, transformer |
| `bus_shelter`, `bus_stop_sign` | Shelter with bench and ad panel, and the stop pole |
| `utility_box` | Roadside control cabinet |
| `guardrail_w` | One 4 m W-beam bay |
| `corner_drain_guard` | High detail at the first left alley. One 5.2 m gutter channel with an inset grate and a flanged 2.8 m sidewalk rail. |
| `tactile_pad` | 2 × 4 warning tiles (dots), for crossings |
| `kerb_return_ahead`, `kerb_return_behind` | Kerb nose where a side street meets the pavement, one per hand |

The GLB is about 74 KB with `EXT_meshopt_compression`, 4,208 triangles, 22 material draws, and no
textures, lights, cameras or animations.

Reused instead of remodelled: street lamps, pedestrian guard fences (`sidewalk_guard`), bicycle racks
(`station_bicycle_rack`), planters (`street_planter`), the continuous tactile strip, and manhole and grate
decals (`src/tokyo-road-decals.ts`).

## Source and licensing

Original geometry and materials made for Skyline Rush with the repository's Tokyo `Piece` builder
(`assets-src/tokyo-afterdark/`, imported read-only). The street-detail concepts listed in
`asset-brief.md` were viewed for reference only. None of their pixels are in the master, the export or the
renders. There are no third-party assets and no attribution requirements. The work is contributed under
the repository's existing terms.

## Rebuild and check

From the repository root, with Blender 5.2.3 and the pinned glTF Transform:

```sh
bash assets-src/tokyo-street-infra/build.sh
node assets-src/tokyo-street-infra/check.mjs
```

Before export, the build checks manifold topology, positive volume, loose vertices and ground contact. The
check decodes the delivered GLB and asserts node names, pivots, materials and budgets. `lineup.png` and
`signal.png` are lit previews (green and walk lenses on). `front.png` and `side.png` are clay renders.
