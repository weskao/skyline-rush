# Tokyo back-street homes kit: asset brief (Phase 0)

```text
ASSET      AR_TokyoHomes (GLB id `tokyo-homes`)
CATEGORY   architecture, modular kit: four house species (each with a `_medium` node), three lane-edge walls,
           three garden plants, one alley lane strip
VIEWS      street-details/residential-alley.png: eye-level perspective down a dusk lane, about 1.6 m eye height,
             ~35 mm, houses fill ~70% of the frame height, ground line at ~85% down. Concept: silhouette and detail only.
           neighborhood-aerial.png: high oblique (~45 deg elevation, long lens), rows of 2-storey tile roofs and
             alleys between them. Concept: roof rhythm, lot spacing, roof colour mix.
           neighborhood-scramble-crossing.png: street-level crossing with the low-rise back streets beyond. Mood only.
           No orthographic sheet: every dimension comes from the scale cues below, none from pixel measurement.
SCALE      door 2.0 m (lattice entrance), storey 2.8-3.0 m, block wall 1.4-1.6 m (6-7 courses of 0.2 m block),
           lane 3.2 m (two people and a bicycle in the reference). Used: kominka 7.4 x 7.6 x 7.0 m, flat 6.8 x 7.2 x 6.4 m,
           shed 6.4 x 6.8 x 5.8 m (gable on the lane), apartment 9.6 x 6.6 x 7.8 m (2 storeys + roof),
           walls 6 m long, lane 3.2 x 12 m.
PROPORTIONS storey height / house width ~ 0.4; eave overhang ~ 0.6 m (1/12 of width); roof pitch ~ 25-30 deg;
           ground-floor glazing band 1.0-2.0 m; block wall height / storey ~ 0.5; lattice slat pitch ~ 0.1 m;
           balcony depth 0.9 m at 3.2 m; gutter 0.12 m below eave line; garden tree 3.0-3.6 m (just over the wall);
           lane width / house width ~ 0.45.
PARTS      house: plinth, walls, roof (gable or hip, separate tile and ridge colours), eaves, gutters + downpipe,
           sliding entrance + lattice (koshi) slats, sash windows, balcony (apartment), external stair (apartment).
           All rigid, joined per node (one mesh per variant), origin at ground centre, front facing -Y (the lane).
           Walls: block with vent blocks and cap, board fence on a block base, gate with posts and roof.
           Plants: pine (cloud pads), maple (lozenge clumps), hedge. Lane: asphalt strip with U-gutter lids.
SILHOUETTE tile roofs with deep eaves and a dark ridge; low block walls at the lane edge; warm lit shoji
           behind lattice at dusk; tree crowns just over the walls; narrow lanes between rows.
MATERIALS  Shared Tokyo kit palette (assets-src/tokyo-afterdark/kit_geometry.py, read only): "Street structure"
           (vertex colours: smoked grey ibushi tile 3a4250, plaster c9c0ab, timber 4a3a2e, aluminium sash 8f9598,
           block 8a877e) and "Amber fixtures" (lit windows and entrance lamps, dimmed by tokyoLampGain by day).
           No texture, no new shader program.
ARTICULATION none (static kit pieces)
INFERRED   backs and gable ends of every house (not shown in any reference; mirrored front massing with smaller
           windows); house depths (aerial roofs suggest ~7 m); roof pitch (read from the aerial only roughly);
           garden plant species. AC units, potted plants, poles and wires are other agents' species (D and C):
           shown as plain proxies in review renders only, never in the GLB.
TARGET     Three.js r186 GLB (meshopt), Medium and above through the Tokyo detailed look; budget 6,000 triangles,
           120 kB; game camera chase at ~3 m height, 60 deg FOV; a house 30-50 m off the road reads 60-140 px tall
           on a 900 px viewport.
```

Reused, not duplicated: the gable roof follows the pattern of the kit's street-front houses
(`assets-src/tokyo-afterdark/neighborhood.py`, inline code there, re-implemented as `gable_roof` in `homes.py`
because the kit file is another agent's and offers no importable builder). The street-front houses stay in the
main kit; these homes stand behind them.
