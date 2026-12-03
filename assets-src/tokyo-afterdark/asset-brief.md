# 東京夜行 · Tokyo Afterdark environment brief

Use the four [production concepts](ref/README.md) for composition, silhouette and material relationships. Use the
game's measured route frames for dimensions. The concepts compress the 10 km route and use independent
perspective cameras, so apparent distances and storefront widths are inferred.

| Reference | Review view | Forms and dimensions |
| --- | --- | --- |
| Aerial | Orthographic route overview and oblique clay blockout | 24 m road, 10 km start to finish, with a visible continuation; four districts in driving order |
| Crossing | Driver-height approach at 690 m, 50° horizontal framing target | Edges at ±12 m, parallel four-lane road, zebra paint, stepped shop podiums at a 7 m setback, layered cyan screens above warm shopfronts |
| Construction | 3/4 overview at 3,900 m and chase view in the hairpin | S from 3,120 to 3,640 m, then a 180° return between 3,730 and 4,590 m; amber lights, a steel crane and service sheds on the inside |
| Rail | Level chase view at the 4,880 m approach | Parallel low concrete piers beyond the lane shoulders, steel ribs and a recognizable pale commuter train with a jade stripe; preserve the existing 4,880–5,300 m driving envelope |
| Tower | Chase view from the S-bend exit at 3.58 km toward the outer plaza at 4.02 km | Taper from splayed red legs to an amber observation deck and a narrow mast; tower center sits 130 m left of the driving line |
| Finish | Chase view of the final boulevard and gantry | Keep the continuation visible through the gate |

## Route and saved data

- Finite track remains 10,000 m. The existing shortcut and both Hyperdrive sections retain their distance and rules. The rail underpass keeps its exact active section and gains a constant bearing and grade.
- New finite records and ghosts use `tokyo@6`. Tokyo Endless, Event Lab and Daily use road layout 3. Cups with Tokyo use layout 10. Existing records remain stored and readable. The new finite best id needs the existing Firestore allowlist update before cloud use in a shipped build.
- Primary curves, shoulders, minimaps, prop placement and run-out share the live World Tour road frame. Use metres, Z-up in Blender, and the existing GLB export axis conversion. Review with clay before materials.

## Surface, light and delivery

- The open-air cyan plaza leads into the amber construction island. The vermilion tower and its warm balcony light mark the midcourse plaza before the amber rail underpass. Restrained cyan street accents lead into the finish boulevard.
- Use the generated art for visual guidance and original Blender geometry and materials for models. The crossing's LED panels display original abstract artwork. Keep the broad screens softer than the narrow marker lights. Keep the neutral midnight sky behind the city and reserve light contrast for the lane.
- Reuse the existing CC0 asphalt where it fits the continuous World Tour UVs. Low quality and failed assets use the existing lightweight renderer. Validate GLB count, draw budget, clipping and shader warmup with the shared look workflow.
