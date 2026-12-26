## ASSET

VH_TokyoBus (TOK-BUS-01), Tokyo Afterdark's green-and-cream-white low-floor city bus. The orange destination displays read 渋谷駅.

## CATEGORY

Vehicle, wheeled, two-axle Japanese city bus. The reference depicts a right-hand-drive bus with left-side boarding.

## VIEWS

The images under `docs/designs/3d-pipeline/track-profiles/tokyo/` are concept references. Azimuth is measured from the nose toward the left. Fill and ground line are approximate percentages of each panel's height, with the ground line measured from the top.

| Image and view | Azimuth / elevation | Lens estimate | Fill / ground line |
| --- | --- | --- | --- |
| `vehicles/city-bus-turnaround.webp`, left | 90° / 0° | 0 mm, orthographic | 89% / 95% |
| Same, front | 0° / 0° | 0 mm, orthographic | 88% / 95% |
| Same, right | 270° / 0° | 0 mm, orthographic | 90% / 96% |
| Same, rear | 180° / 0° | 0 mm, orthographic | 87% / 94% |
| Same, top | 0° / 90° | 0 mm, orthographic | 68% / obscured |
| Same, front-left | 38° / 8° | 50 mm | 84% / 91% |
| `neighborhood-city-bus.webp`, wet bus stop | 37° / 4° | 35 mm | 45% / 72% |

The turnaround crops are in `ref/`. The street image informs livery and lighting. The [interior cutaways](../../docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/bus-interior/README.md) guide the aisle, rear steps, and fare reader beside the front door.

## SCALE

One unit is one metre. The GLBs use +Y up, −Z forward and a ground-centre pivot. The left profile supplied the 878 px body length, scaled to 10.0 m. The body and attached trim use the 2.49 m width of the [Isuzu Erga low-floor city bus](https://www.isuzu.co.jp/museum/tms/2007/pdf/tms2007.pdf#page=8). The model's overall height and length including mirrors are within 0.06 m of that variant's published 3.27 m height and 10.425 m length. The body, wheel and pivot measurements are recorded in `bounds.json`.

| Measurement | Metres |
| --- | ---: |
| Hull length × width, overall height | 10.0 × 2.49 × 3.296 |
| Wheelbase, wheel radius, axle track | 5.22 / 0.48 / 2.107 |
| Hull front, hull rear from the pivot | 5.0 / 5.0 |
| Front axle Z, rear axle Z | −2.36 / +2.86 |
| Tyre bottom Y | 0.02 |

The mirrors project 0.34 m ahead of the nose. Placement clearance accounts for mirrors and bumpers beyond the 5.0 m hull front.

## PROPORTIONS

The following reference-derived targets use the calibrated left and front elevations. Ratios are rounded from the dimensions used in `build.py`.

| Feature | Normalized target |
| --- | ---: |
| Hull width / length | 0.249 |
| Overall height / length | 0.330 |
| Wheelbase / length | 0.522 |
| Front overhang / length | 0.264 |
| Rear overhang / length | 0.214 |
| Wheel diameter / overall height | 0.291 |
| Floor height / overall height | 0.091 |
| Window sill / overall height | 0.422 |
| Window band height / overall height | 0.397 |
| Livery band height / overall height | 0.140 |
| Front and centre door widths / length | 0.136 / 0.122 |
| Roof A/C length / length | 0.328 |

## PARTS

| Build order | Parts and attachment |
| --- | --- |
| 1 | Rigid, separate `body` shell with cut wheel arches. |
| 2 | Separate, rigid `livery`, `glass`, and `trim` meshes follow the shell. Left door glazing, window frames, wipers, grilles and mirror housings follow the turnaround. A separate polished lens faces rearward on each fixed mirror. |
| 3 | Rigid `roof_unit` and `roof_grilles` attach above the shell. |
| 4 | Fixed `headlamp`, `tail_light`, `destination_front`, and `destination_rear` meshes attach to the front or rear face. The `turn_signals` group contains independently controlled left and right meshes. |
| 5 | Four separate tyres sit at the axle offsets. Rim and nut meshes attach to the wheel spin pivots. |
| 6 | Empty wing contract nodes and separate fixed thruster, fan, and rear-nozzle meshes complete the rig hierarchy. |

## SILHOUETTE

- Long, low-floor slab with softened roof corners and two prominent wheel arches.
- Lightly tinted glazing shows green bench seats, yellow grab rails, warm ceiling lights and the right-hand driver station. Two tall passenger doors sit on the left.
- Raised roof A/C pod and forward stalk mirrors.
- Green flank sweep and amber 渋谷駅 destination panels on the front, side and rear.

## MATERIALS

| Material | Role and finish |
| --- | --- |
| `bus_paint`, `bus_livery` | Cream-white shell and dark green stripes, roughness 0.32, clear-coated in the GLBs. |
| `bus_glass`, `bus_glass_dark`, `bus_lens` | Near windows have alpha 0.31 and roughness 0.12. Far windows are opaque. Lamp lenses use a separate translucent material. Transparent parts preserve depth testing and leave depth writes to opaque parts. |
| `bus_floor`, `bus_seat`, `bus_pole`, `bus_cabin` | Dark flooring, KTX2 green upholstery, yellow rails and warm emissive ceiling strips. |
| `bus_mirror` | Silver rear-facing mirror lenses, metallic 0.94 and roughness 0.095 before the shared outdoor response. |
| `bus_trim`, `bus_tire`, `bus_rim` | Black trim, dark rubber, and metallic grey rims, roughness 0.50, 0.82, and 0.34 respectively. |
| `bus_display`, `bus_display_low` | Amber destination dots baked from Blender's bundled Noto Sans CJK Regular (SIL OFL) into 512 × 128 and 256 × 64 KTX2 emissive atlases. |
| `bus_led`, `bus_lamp`, `bus_light` | Amber indicators, warm-white headlamps and red tail lamps. |
| `bus_fan`, `bus_nozzle` | Flight hardware, blue-grey and dark metallic grey, roughness 0.45 and 0.26. |

The instanced traffic bake keeps the upholstery base map and destination emissive map on their respective batches. The other batches use shared material colours. See [the source specification](SPEC.md) for the collection and material contracts.

## ARTICULATION

The playable-car binding contract in `src/garage-model-rig.ts` is preserved. `body`, `wheel_fl`, `wheel_fr`, `wheel_rl`, and `wheel_rr` use the existing rig names. Each wheel has an `_axle` offset and a named `_spin` pivot. `wing`, `wing_blade`, `wing_tip_l`, `wing_tip_r`, and `wing_rams` are empty contract nodes. `lift_fans`, `lift_fan_01`–`04`, `thruster_01`–`04`, and `nozzle_rear_01`–`04` carry future playable-car hardware, which the traffic bake omits. Lamp and material names retain the rig suffixes, including `headlamp`, `tail_light`, `bus_paint`, and `bus_light`. Tokyo's decorative stage spins the mounted wheels, gently pitches and lifts the shell, and signals independently of the steady route display.

## INFERRED

The AI turnaround supplies proportions and details. The real-bus scale prior reconciles the views, and the resulting dimensions describe this asset. Lens estimates, tyre and arch clearances, corner radii, and mirror standoff are modelling choices. The flight hardware follows the game's car rig. The source images show interiors through glass. The window openings are cut into the shell and glazed. The cabin is modelled through the doors, seats, aisle and rear floor. Mirror lenses sample the shared outdoor environment map.

## TARGET

Three.js, Meshopt-compressed GLBs with KTX2. Medium through Ultra use the full shell and show the cabin within 40 m of the camera. Beyond 40 m, opaque windows and the smaller board replace the near parts. Low uses the simplified shell and far parts at all distances. LOD0 has 18,738 triangles (309,884 bytes) and LOD1 has 4,592 triangles (94,912 bytes). Tokyo's live traffic can include several collidable buses. A separate parked copy uses the paved left-side bay.
