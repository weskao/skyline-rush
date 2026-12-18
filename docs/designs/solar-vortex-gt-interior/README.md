# Solar Vortex GT cockpit reference

Design target for the Solar Sprint (black/yellow) car on `feature/solar-vortex-gt`.
These are **concept references for Blender**, not released models, functional HUD,
engineering dimensions, or homologation. The four sheets leave the game and its
existing exterior untouched.

| Sheet | Use |
| --- | --- |
| [01 · Cockpit architecture](01-cockpit-architecture.webp) | Left-hand-drive plan, driver's side cutaway, rear three-quarter, and dashboard elevation |
| [02 · Racing bucket seat](02-racing-bucket-seat.webp) | Front, left, rear and top orthographic references, plus front/rear three-quarter views |
| [03 · Component details](03-cockpit-component-details.webp) | Wheel, cluster, controls, door insert, pedals, harness openings and sliders |
| [04 · Instrument and centre UI](04-instrument-and-centre-ui.webp) | Pit and track display states, centre timing, hierarchy and palette |

The first three sheets share one cockpit blockout. Front, left and rear seat
orthos use the same scale; the top view is enlarged. Use the game master
[`solar-vortex-gt.blend`](../../../assets-src/cars/solar-vortex-gt/solar-vortex-gt.blend)
to establish packaging, axes, and actual clearances. The cockpit concept must not
alter the existing door, rear deck, retractable roof, wing, exterior livery, or
camera/vehicle handling behavior. Preserve the editable source separately from
the generated high/low runtime GLBs. See the
[car rebuild notes](../../../assets-src/cars/solar-vortex-gt/README.md).

The small exterior thumbnail is the existing
[Solar Sprint picker art](../../../public/feature-assets/garage-public/car-picker/solar-vortex-gt@3x.webp).
