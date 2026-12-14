# All selectable cars — Garage door connection references

Source baseline: `develop` at `587f53b24a1e42bbe28d5e88efbac655cd469b62`.
Scope is the four entries in [src/car-catalog.ts](../../../../src/car-catalog.ts), including unlocked and trial cars. These are AI-generated engineering **concept references**, not measured factory drawings or verified Blender/game captures. Original PNG pixels are retained; none of these source art files is a runtime texture.

## Image index

| Car (catalog ID / model ID) | Primary reference | Supplementary draft (detail study only) |
|---|---|---|
| 天航 R2 / Stratosway R2 (`roadster` / `roadster2`) | [Dihedral door with fixed bracket, moving leaf and link travel](../../../../assets-src/cars/roadster2/door-references/01-dihedral-hinge-linkage.png) | [Jamb and section](../../../../assets-src/cars/roadster2/door-references/02-draft-door-section.png); do not use the inaccurate four-leaf overhead panel |
| 夜鋒 GT / Vantaire GT (`crimson-gt`) | [Front hinge and top section](../../../../assets-src/cars/crimson-gt/door-references/01-front-hinge-kinematics.png) | [Door section / seal / latch](../../../../assets-src/cars/crimson-gt/door-references/02-draft-door-section.png); do not use the inconsistent full-car top/open panels |
| 裂鰭 T2 / Riftfin T2 (`riftfin-t2`) | [Front hinge, sill, door inner skin and two positions](../../../../assets-src/cars/riftfin-t2/door-references/01-front-hinge-door-assembly.png) | [Hinge jamb closeup](../../../../assets-src/cars/riftfin-t2/door-references/02-front-hinge-jamb-closeup.png) · [Closed shut-line section](../../../../assets-src/cars/riftfin-t2/door-references/03-closed-door-shutline-section.png) |
| 蒼鋒 GT / Cyan Widebody GT (`cyan-widebody-gt`) | [Front hinge, framed side glass, sill and striker](../../../../assets-src/cars/cyan-widebody-gt/door-references/01-front-hinge-door-assembly.png) | — |

Priority is connection geometry, not exact resizing of bodies to the artwork. Riftfin has no mirrors in the current game mesh; do not add them merely because a concept view suggests them. Cyan's existing mirror is body-fixed ahead of the front shut plane. Do not add a different roof, wing, exhaust or wheel design to match a concept. The project's actual editable Blender masters, shipped GLBs, `door-fit.json`, original reference sheets, and in-app rendering are authoritative for dimensions, shape, and ownership. Hinge connection and appropriate door seam improvements are the only intended changes.

## Handoff

- [BLENDER-HANDOFF.md](BLENDER-HANDOFF.md) — copy the implementation prompt to the Blender-capable coding agent.
- [RIFTFIN-T2-HANDOFF.md](RIFTFIN-T2-HANDOFF.md) — focused Riftfin door-to-body connection and curved shut-line supplement.
- [TODO.md](TODO.md) — evidence gates; only the source images and handoff are complete here.
- [REFERENCE-MANIFEST.md](REFERENCE-MANIFEST.md) — exact image paths, pixel sizes, checksums and source references.

## Shared door-hardware contract

Each car has one door set, built by the shared kit and moved by the shared rig. Both read the car's
`assets-src/cars/<id>/door-fit.json`, so the hinge axis in the mesh is the axis the door turns about.

| Layer | File | Owns |
| --- | --- | --- |
| Blender kit | `assets-src/cars/door_kit.py` | Conventional: hinge pillar, fender liner, knuckles and pins. Dihedral: body bracket, door leaf plate, knuckles and pin on the tilted axis, link arm, gas strut. Both: jamb returns, seals, striker, door inner skin, edge returns, latch, link bars. |
| Runtime rig | `src/door-hardware.ts`, called by `createDoorPreview` in `src/roadster-doors.ts` | Hides hardware while the doors are shut, carries the door-side parts with the door and re-aims each link every frame (allocation-free). |
| Contract test | `tests/door-hardware-contract.test.js` | Every packaged GLB, High and Low, both doors, at travel .1/.25/.5/.75/1 and back to 0. |

### Node names

All nodes sit at the model root, one per side `<s>` (`l` or `r`):

- `door_hinge_fixed_<s>`: body-side hardware. It never moves and sits on the body skin (within 5 mm).
- `door_hinge_leaf_<s>`: door-side hardware. It is reparented into the door hinge group while open and sits on the door skin (within 5 mm).
- `<link.node>_<s>`: an empty on the link's body anchor. Its bar child (`<link.node>_bar_<s>`) points at the door anchor; the rig turns the empty so the bar keeps pointing there. A gas strut also has a rod child (`<link.rod>_<s>`) that the rig slides out of the tube as the anchors part.
- Every `door_<part>_<s>` except `door_handle_<s>` is hardware. A car with no open door draws none of it, so race and closed-Garage cost is zero.

### door-fit.json fields read by the kit

- `pivot` [x, y, z]: right-side pin axis. The kit builds conventional cars around a vertical axis. Conventional cars use `release: [0, 0]`, so the door turns purely about the pins.
- `frontZ`, `frontSlope`, `rearZ`, `rearSlope`, `sillY`: the runtime cut planes. Every return follows them.
- `frontBreakY`, `frontUpperSlope` (optional): a bent front shut line. `front_z()` in the kit matches `doorFrontZ` in the runtime.
- `hardware`:
  - `hingeY`: hinge heights.
  - `knuckleR`, `knuckleH`: knuckle radius and half height. The fixed half sits below `hingeY` and the door half above it.
  - `thickness`: door depth.
  - `beltY`: top of the door box.
  - `latchY`: latch height.
  - `seal`: seal bead size.
  - `pillarGap`, `pillarDepth`: position and depth of the hinge-pillar face ahead of the knuckles.
- `links[]`: `{ node, body: [x, y, z], door: [x, y, z], rod? }` right-side anchors, for example a check strap. The kit builds the bar; the rig aims it. With `rod` the link is a gas strut, its tube and rod sized from the stroke over the full turn.

Dihedral doors (`style: "dihedral"`) set `fixedAxis: true` and `release: [0, 0]`: the door turns about one tilted pin axis through `pivot`, the axis of `euler` taken as one rotation (`doorPose`, `hinge_axis()` in the kit). Their `hardware` block replaces `hingeY` and the pillar fields with:

- `hingeS`: hinge stations along that axis from the pivot (axis pointing up). The fixed knuckle ends at each station, the door knuckle starts there.
- `bracketFeet`: one point per station on the body skin; a leg runs from each fixed knuckle to its foot and a base plate joins the feet.
- `leafEdge` [a, b]: the door-side plate along the door's front edge; each door knuckle's gooseneck meets it.
- `mounts`: `{ <link node>: foot }`, a lug from the body up to that link's body end.
- `strutR`: gas strut tube radius (the rod is half).

Optional `hardware` fields for either style keep hidden parts inside a body whose paint is not where `skin_x` says. Leave them out and the kit builds the same geometry as before:

- `inset`: how far the jambs and door returns stand in from `skin_x` (default 2 mm). A decimated Low LOD's paint can lie several mm inside it.
- `draft`: how far the door's front and rear shut faces lean into the door at full depth. This keeps their inner edge clear of the fender as the door swings.
- `frontStep`: how far the door box's front face stands behind the cut, clear of the fender lip.
- `boxLoY`, `boxLoSlope`: the door box bottom, and how much it rises per metre of z, for a door sill that climbs toward the rear.
- `jambMinY`: the rear jamb starts here instead of the sill, above a wheel arch the cut runs into.
- `sillRearZ`: where the sill jamb ends.
- `sillInset`, `sillDepth`: the sill jamb's inset and depth, to keep it off a hollow rocker's walls.

Put a rigid link's body end on the pin axis so its length holds at every angle. Keep every arm, strut and plate clear of the fixed shell over the whole sweep; probe it before building.

### Adding a new car's doors

1. Fit the runtime cut and pivot in `door-fit.json`:
   - Put the pivot near the skin, ahead of the front shut line, so every door point lies behind the axis.
   - A pivot further inboard moves the lower front corner into the fender.
2. Add the `hardware` block and `links`.
   - Check that `skin - (pivotX + knuckleR) > 0` at each `hingeY`, so the knuckles stay inside the skin.
3. In the car's build script:
   - Add `assets-src/cars` to `sys.path`.
   - Call `build_conventional_door(collection, fit, skin_x, material, part, node)`, or `build_dihedral_door` with the same arguments. `skin_x(y, z)` is the body's outer half-width there.
   - Leave the hardware out of the AO bake (`ao_hidden`): it is hidden while the doors are shut.
4. Rebuild the car (build, bake, export, optimize, `check-glb --promote`, for High and Low), then re-pin the manifest hashes. The manifest `nodes` list is the shared rig contract; do not add hardware nodes to it.
5. Remove the car from `PENDING` in `tests/door-hardware-contract.test.js` and run it.
   - It must pass on both LODs.
   - Shift the pivot by 3 cm in a scratch copy and check that the test fails.
6. Capture closed and open WebGL frames on desktop and both phone orientations: whole car, hinge close-up, jamb close-up.

Dihedral sets (Stratosway R2, `assets-src/cars/roadster2/door-fit.json`) use the kit's `dihedral_door` under the same node names. No car gets its own copy of the kit.
