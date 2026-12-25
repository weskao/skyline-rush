# Tokyo Afterdark street infrastructure

**Asset** · PR_TokyoStreetInfra, a kit of static roadside pieces with separate lens nodes.

**Category** · Prop, modular kit (static; the signal lenses are separate nodes so the runtime lights one
legal state at a time).

**Views** · All three references are perspective concepts. They are used for silhouette and detail only,
never for measurements:

- `docs/designs/3d-pipeline/track-profiles/tokyo/street-details/street-furniture-kit.webp`: signals,
  guardrail, lamp, convex mirror, shelter, pole, rack and planter, three-quarter at eye height, about 35 mm.
- `.../street-details/curb-utility-detail.webp`: tactile paving, drains, manholes and the utility box, a
  high three-quarter close-up.
- `.../street-details/closeup-street-corner.webp`: kerb return, guard fence and signal mounting, eye height.

The concept draws every signal lamp lit. The model ships each lens as its own node, and the game lights
one legal state.

**Scale** · Real Japanese street hardware, 1 unit = 1 m:

| Piece | Size and source |
| --- | --- |
| Signal mast | 7.0 m pole, lamp head centre at 5.65 m (Japan's minimum signal clearance is 4.5 m), 4.75 m arm, 3-lamp horizontal head with lenses 0.29 m across |
| Pedestrian signal | 3.6 m post, head 0.66 m tall |
| Convex mirror | 0.8 m disc on a 3.2 m orange post |
| Utility pole | 11 m concrete pole, crossarm at 10.55 m, transformer drum 1.1 m tall |
| Bus shelter | 3.8 × 1.8 × 2.72 m |
| Bus stop sign | 2.3 m |
| Utility cabinet | 1.1 × 0.68 × 1.48 m |
| W-beam guardrail | 4 m bay, rail at 0.5–0.82 m |
| Tactile pad | 2 × 4 tiles of 0.3 m |
| Kerb return | 0.13 m kerb, 0.27 m nose radius |

**Proportions checked** · Arm length to pole height is 0.68. Head width to arm is 0.27. The pedestrian head
sits at 2.65 m, under the vehicle head. The mirror disc is 25% of the post height. The pole's crossarm
width to height is 0.15. The shelter's roof height to its length is 0.72.

**Parts** · One mesh per node. The lens nodes (`signal_mast_red`, `_amber`, `_green`, `_stop`, `_walk`)
share the mast's origin and are drawn only in their lit state.

**Silhouette** · Cantilever arm with a horizontal three-lamp head and visors. Orange mirror post with a
round disc and hood. Concrete pole with a yellow and black sleeve, a crossarm and a transformer drum.
Shelter with a slanted roof and an ad panel.

**Materials** · The kit's shared palette: `Street structure` (vertex colours), `Cyan signage` and
`Amber fixtures`, plus three emissive signal materials copied from the cyan material. No textures.

**Articulation** · None. The signal state is a runtime choice of which lens nodes to draw.

**Inferred** · The back of every piece, the cabinet's door layout and the shelter's rear panel. The
references show none of them, and they follow common Tokyo street hardware.

**Target** · Three.js r186, Meshopt GLB. Budget 6,000 triangles and 120,000 bytes, no textures. The chase
camera sits about 1.4 m up and 6 m back. A roadside signal is 80–200 px tall at gameplay distance.
