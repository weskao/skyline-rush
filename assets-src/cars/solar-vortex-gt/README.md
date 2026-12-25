# Solar Vortex GT

The original project-supplied Tripo scan is preserved as `solar-vortex-gt-tripo.blend`
(Git LFS SHA-256 `0def56b81d0f558f63d0247db2b62e0d7ddd3c2443398434f01de1d35518916d`).
Open `solar-vortex-gt.blend` for the editable game car. Its atlas is packed.
The factory finish is Solar Sprint (曜黑競速黃). The Garage keeps the current paint
when changing cars. Restore the factory finish to see the original yellow and black
livery. Other finishes recolor just the yellow panels.

The file opens with both doors and the hardtop closed. The windscreen and both
side panes share a separate smoked glass mesh. Their reflections follow the scene.
The side panes travel with the doors. The rear deck lifts the original Tripo
engine cover, including its centre spine, recessed scoops, swept outer ducts
and tapered aft pocket. Its edges clear the fixed wing supports. The Garage cuts the paired
scissor doors from the shell using `door-fit.json`. The roof retracts under the
rear clamshell. Its position carries into driving for this session. Reduced motion
skips the transition. The rear wing stays fixed.

The four centre outlets fire for BOOST. NITRO adds the nearer pair of side outlets.
Combining both lights all eight. Auxiliary jets are shorter so that the equipped
trail remains legible behind the car.

## Rebuild

Run the commands in `src/model-manifest-solar-gt.ts` from the repository root
with the source hydrated, the Blender release from `make -s blender-version`,
pnpm dependencies and the project KTX tools.
The Blender step replaces the game master. It uses the atlas for the flank that
survives mirroring, baking at 2048 × 2048 before filtering to 1024 × 1024.
`atlas.py` unwraps only what a camera can see and gives it one density (about
4.3 mm a texel). It also keeps a card of flat colours for the parts below, so they
add no material. `livery.py` replaces the scan's smeared colours with clean paint,
and `vinyl.py` holds the stripes as curves measured on the references. Edit a
stripe there, never in the atlas. `tail.py` paints the deck, its pinstripe, the
red lip lamp in a smoked housing and the side lamps from measured positions.

These modules replace parts that the scan melted. Each cuts its opening with
`panels.py` and fits the new part to the shell around it:

| Module | Parts |
| --- | --- |
| `lamps.py` | Headlights (reference optic and clear lens) |
| `bonnet.py` | Bonnet vents, lock plates |

The bumper is the scan's own: splitter, yellow corner blades, lamp pods and grille.
`keep_front` in `livery.py` also leaves the scan's shading and stripes on the bumper
and fender tops, tinted to the livery's yellow. The windows carry no rivets, and both
glass materials use blended transparency so that Blender's viewport shows no white grain.

`headlamp-reference.png` reprojects the original lamp face from the `0.34.0`
development model at `9f160e4f` onto the current fender socket. The separate
`headlamp-emission.png` lights the white guides while the projector, amber accent
and housing keep their daytime colour. Both sides use the named `headlamp` mesh
and `solar_lamp` material for automatic lights and the opening cinematic.
`tests/solar-refinement.test.js` checks the lamps and the flank's texel size on both LODs.
The paint, dark trim and red lenses share a 512 × 512 map with roughness in
green and metalness in blue. The builder smooths shallow changes in surface
normals while preserving sharp edges. It cuts the wheel wells and roof panels
and fits the cockpit, rolling gear and hardware. The five recessed Y spokes are
part of the replaceable face. The rotating tyres keep their paired tread maps
during rim swaps. Four circumferential channels and staggered shoulder slots use
tangent-space normals and diffuse shading. They do not change handling.
`badge.py` removes the emblems that came with the scan and leaves smooth panels at
the nose and tail. `emblem.py` seats the car's own emblem there: three flames wound
into a white-hot heart, cooling through yellow and orange to red, on a raised
medallion with a gold rim. Both discs are one `solar_emblem` mesh with its own material,
a 256 × 256 colour texture and a matching normal map that raises the flames. The
vortex turns the same way at both ends of the mirrored body and keeps its colours
under every paint. After changing the artwork in `emblem_art.py`, run
`python3 assets-src/cars/solar-vortex-gt/emblem_art.py` before the Blender step.
The mirrored body keeps its UV seam on the centreline
(`mirror.offset_u` in `build.py`), otherwise the low LOD smears paint across the
fold. `hardware.py` tucks the inner door skin in at the sill because the low LOD
draws that edge up to 5 mm farther inboard. `tests/solar-badge.test.js` checks
the panels, the emblem, the seam and the strap colours on both LODs. After an intended
change to the outline, regenerate `tests/fixtures/solar-hull.json` with the
command in `tests/helpers/solar-cockpit.js`.
The intermediate bake lives in `.artifacts/solar/`. For assembly-only changes, append
`-- --assemble` to the Blender command to reuse the body bake. This still needs
the full Tripo file. `engine_cover.py` crops its mesh, welds the UV seams,
reduces the insert and bakes 512 × 512 diffuse and normal maps. Recheck the
manifest hashes, both GLBs and the generated shimmer geometry after rebuilding.

The two-seat cockpit under `solar_cockpit` comes from `cockpit.py` (tub, floor,
sills, bulkheads, door cards), `cabin_seat.py` (carbon buckets, mounts and
six-point harness), `cabin_controls.py` (wheel, paddles, displays, switches and
pedal box) and the shared mesh helpers in `cabin_geom.py`. They draw on one
`solar_cabin` atlas whose rectangles are listed in `cabin-atlas.json`. After
changing a rectangle or its paint, run
`python3 assets-src/cars/solar-vortex-gt/cabin_atlas.py` before the Blender step
to repaint `cabin-atlas.png` and `cabin-emission.png`. The harness and door pulls are
black webbing with yellow stitching; only the buckle's release lever is red. The displays show their
standby page and are not connected to live race data.
`tests/solar-cockpit.test.js` checks the cockpit on both LODs.

Use the game model for the transparent picker only. The shared Solar Sprint card
uses the Coral close-up described in the [paint artwork notes](../../../public/feature-assets/garage-public/paint-cards/README.md).

```sh
mkdir -p .artifacts/solar
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P assets-src/cars/riftfin-t2/card/render_cards.py -- picker "$PWD/.artifacts/solar/picker.png" "$PWD/assets-src/cars/solar-vortex-gt/solar-vortex-gt.blend"
magick .artifacts/solar/picker.png -flop -trim +repage -resize 418x184 -background none -gravity center -extent 432x198 .artifacts/solar/card.png
cwebp -q 93 -alpha_q 100 -exact .artifacts/solar/card.png -o public/feature-assets/garage-public/car-picker/solar-vortex-gt@3x.webp
```

## Price and access

The four existing points offers in `src/wave3-demo-settlement.ts` cost 25 and 100
for thrusters and 45 and 80 for launch flares. Their median is 62.5 points.
The mid-engine coupe and its four central outlets suggest a Corvette Z06 as a
pricing analogue. Compare the [2027 Z06 Coupe 1LZ at US$121,695](https://news.gm.com/home.detail.html/Pages/topic/us/en/2026/nov/1104-corvette.html)
with its [Borla exhaust at US$5,500](https://accessories.chevrolet.com/product/c8-z06-cat-back-dual-mode-exhaust-upgrade-system-with-black-pvd-coated-tips-by-borla%C2%AE-associated-accessories-19435241).
Scaling the median by this ratio gives 62.5 × 121,695 ÷ 5,500 ≈ 1,383 points,
rounded to **1,400**. This is a balance estimate for a fictional car.
With 20 starting points and 20 per eligible base finish, that takes 69 finishes
before mission bonuses.

The trial build uses the existing Wave 3 demo wallet. The vehicle follows the
active account's demo save and its seven-day retention since the last save.
A reset or expiry removes access. The locked build permits previews only.
The purchase shows the shared reveal once. Choosing Drive equips the car.
