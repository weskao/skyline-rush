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
