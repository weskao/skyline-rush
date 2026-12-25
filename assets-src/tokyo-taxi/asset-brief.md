# Tokyo taxi: asset brief

Reference: `docs/designs/3d-pipeline/track-profiles/tokyo/vehicles/taxi-turnaround.webp` (TOK-TAXI-01), cropped into
`ref/*.png` by `ref/crop_panels.py`; gate mattes from `ref/make_mattes.py`.

```text
ASSET      VH_TokyoTaxi (id tokyo-taxi): Japanese black taxi, classic box-shaped sedan
CATEGORY   vehicle, wheeled (four-door sedan); Tokyo traffic now, a player car later (owner, 2026-12-07)
VIEWS      one 1536 x 1024 turnaround sheet, six panels:
           left side (0..965 x 0..336), front (969..1536 x 0..336), right side (0..965 x 339..663),
           rear (969..1536 x 339..663): orthographic, lens 0, car fills ~55-60% of the panel height,
           ground line at the tyre contact shadow; measured from these.
           top (0..867 x 667..1024): orthographic, but its width (1.77 m) disagrees with front and rear (1.83 m):
           used for the roof sign and plan shape only.
           front-left three-quarter (871..1536 x 667..1024): perspective concept, ~35 mm; detail only.
SCALE      the front and rear mattes gave a 1.83 m body study. The built shell is fitted to 1.695 m.
           The side view sets the length 4.75 m, height 1.645 m to the sign top,
           wheelbase 2.77 m (the playable-car contract axles, z -1.35 / +1.42), wheel radius 0.31 m
PROPORTIONS from the build constants (build/taxi_body.py), gated as silhouettes by world_gate.py below:
           wheelbase / length 0.58 (2.77 / 4.75); roof height / length 0.31 (1.465 / 4.75);
           width / nominal roof height 1.16 (1.695 / 1.465); nose to windshield base / length 0.28 (1.32 / 4.75);
           back-glass base to tail / length 0.17 (0.79 / 4.75); roof length / length 0.30 (1.44 / 4.75);
           sign height / overall height 0.10 (0.16 / 1.645); wheel diameter / height to roof 0.42 (0.62 / 1.465)
PARTS      body (loft + greenhouse joined into one `body` mesh, taxi_paint; arches cut by EXACT boolean): rigid, root
           glass (one opaque dark shell, no interior): rigid, body
           chrome (bumper bars, grille, window surround, mirror stalks, door handles, shut lines): rigid, body
           trim (bumpers, sills, sign base, mirrors, plate): rigid, body
           headlamp, tail_light, signal (amber), roof_sign: rigid, body; separate for emissive materials
           wheels: `<wheel>` contract pivot -> `<wheel>_axle` (hub at x ±0.741, y 0.33) -> `<wheel>_spin` ->
           tire / rim / cap / vents; spin about X
           wing (folding blade on wing_blade, tips empty), thrusters, rear nozzles, lift fans: playable-car contract
           pivots, hidden under the body until the rig deploys them
SILHOUETTE the three-box profile with an upright cabin; the lit roof sign; fender mirrors on long chrome stalks;
           chrome bumper bars at both ends; square headlamps in a wide chrome grille
MATERIALS  (build.py MATERIALS; linear base colour, metallic, roughness)
           taxi_paint: deep black 0.006, metallic 0.35, roughness 0.16, clearcoat 1.0 at 0.04 (rig repaints it as a player car)
           taxi_glass: near black 0.005, opaque, roughness 0.06, clearcoat, double-sided
           taxi_chrome: 0.80, metallic 1, roughness 0.10; taxi_trim: black plastic 0.012, roughness 0.55
           taxi_tire: 0.025, roughness 0.85; taxi_rim: silver 0.62, metallic 0.85, roughness 0.32
           taxi_lamp: warm halogen emissive x3.0 (headlamps and the clear reverse strip); taxi_light: red emissive x2.2
           (rig-driven rear light); taxi_amber: signals and side markers x1.2; taxi_sign: warm lit roof sign x1.8
           no textures: every material is a flat PBR value, shared by every instance
ARTICULATION wheels spin on `<wheel>_spin`; the rig (src/garage-model-rig.ts) moves wing, rams, tips, thrusters,
           nozzles and lift fans. No skeleton, no animation clips.
INFERRED   underside and wheel-well liners (generic flat floor); the far side mirrors the near side; door shut-line
           positions on the right side; the boot lid shape (the sheet shows no open boot); no fuel-filler door
           (omitted); tyre tread (plain); exhaust tip position (rear right, under the bumper)
TARGET     three.js r186 (src/garage-model.ts loader), GLB + meshopt, low LOD by meshopt simplify 0.5;
           traffic at chase-camera distance (~128 px tall at 25 m) and player-car framing
```

The [Toyota Crown Comfort factory specification](https://www.toyota.co.jp/jpn/company/history/75years/vehicle_lineage/car/id60005626/) lists 4.695 m length, 1.695 m body width, 1.515 m roof height, and a 2.785 m wheelbase. The fitted shell measures 1.491 m to the roof and 1.645 m to the lit taxi sign.

## Original concept forms gate (world_gate.py, reference mattes from `ref/make_mattes.py`)

| View | IoU (target 0.90) | Bands outside ±0.03 (band: diff of ref height) and cause |
| --- | --- | --- |
| left | 0.945 | 0 (top): -0.047 roof sign length vs the top-view conflict; 2, 3: +0.032 cabin pillars; 4: -0.036 belt line; 5: +0.061 headlamp glare removed from the matte by the flood fill; 9: -0.154 the matte includes the tyre contact shadow |
| front | 0.929 | 1: -0.037, 6: -0.037, 7: -0.033, 9: -0.048 bumper and lamp edges softened by the sheet's glare; 4: +0.067 mirror and stalk region |
| rear | 0.934 | 3: +0.071, 4: +0.067 mirror and stalk region; 7: -0.034, 9: -0.034 bumper corners |

The IoU target is met on every view. The band tolerance (0.03) is not met on the bands listed above; the causes
named are the matte or reference conflicts found, and bands 2, 3, 4 (left) and 7, 9 (front, rear) are unresolved
modelling deviations of 3-5 cm.

## Deviations from the playable-car contract (all recorded in `check-contract.mjs`)

- Wheel hubs sit on `<wheel>_axle` at x ±0.741, y 0.33 (a narrow-track sedan with 0.31 m wheels), below the
  contract pivots at x ±1.05, y 0.46, as the Crimson GT does.
- Rear nozzles sit one rigid offset (0, -0.34, +0.11) from REAR_PORTS, under the rear bumper.
- Lift fans sit inboard at x ±0.48 under the floor; the thrusters stay on LIFT_PORTS.
- Body width is 1.695 m (1.787 m across mirrors). `fitToRoadsterSize` applies when a model dresses the player car.
- Blender's AgX review renders show the emissives paler than the runtime (tail lights salmon, sign beige);
  the in-game WebGL capture is the judge.
