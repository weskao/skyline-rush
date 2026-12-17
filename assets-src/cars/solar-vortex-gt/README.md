# Solar Vortex GT

The original project-supplied Tripo scan is preserved as `solar-vortex-gt-tripo.blend`
(Git LFS SHA-256 `0def56b81d0f558f63d0247db2b62e0d7ddd3c2443398434f01de1d35518916d`).
Open `solar-vortex-gt.blend` for the editable game car. Its atlas is packed.
Pearl shows the original black and gold finish. Other paints recolor the gold panels.
The wing is fixed. The Garage cuts both front-hinged leaves from the actual body
using `door-fit.json` at runtime. The file opens with the doors closed.

## Rebuild

Run the commands in `src/model-manifest-solar-gt.ts` from the repository root
with the source hydrated, the Blender release from `make -s blender-version`,
pnpm dependencies and the project KTX tools.
The Blender step replaces the game master. It projects the original diffuse texture
onto a reduced shell, cuts the wheel wells and fits the rolling gear and hardware.
The intermediate bake lives in `.artifacts/solar/`. For hardware-only changes, append
`-- --assemble` to the Blender command to reuse that bake. Recheck the manifest
hashes, both GLBs and the generated shimmer geometry after rebuilding.

For the transparent picker, reuse the existing Garage studio lighting and camera.

```sh
mkdir -p .artifacts/solar
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P assets-src/cars/riftfin-t2/card/render_cards.py -- picker "$PWD/.artifacts/solar/picker.png" "$PWD/assets-src/cars/solar-vortex-gt/solar-vortex-gt.blend"
magick .artifacts/solar/picker.png -trim +repage -resize 418x184 -background none -gravity center -extent 432x198 .artifacts/solar/card.png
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
