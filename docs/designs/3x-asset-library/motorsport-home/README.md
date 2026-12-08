# Motorsport Home race-card artwork

| 3× PNG master | Runtime WebP in `public/feature-assets/race-lobby/` | CSS size | Purpose |
| --- | --- | --- | --- |
| `mode-checkered@3x.png` | `mode-checkered@3x.webp` | 144×48 | Finish flag and light streaks for the existing Mode control |
| `daily-grid@3x.png` | `daily-grid@3x.webp` | 144×48 | Track-grid reflections for the existing Daily card |

New raster art was generated without text or UI. The complete 2172×724 sources were
downsampled without cropping or upscaling to 432×144, exactly 3× the 1× CSS artwork
size. They are decorative backgrounds; the game retains native, localized HTML
labels, buttons, and one live 3D renderer.

WebP export used [PolyTool `towebp`](https://github.com/weskao/polytool) at
`4fdd4d9e6a2bd2bea987a00b5acc0c91dfa78727` and cwebp 1.6.0. Run
`towebp -c -q 86` **on copies in a disposable folder** because the command deletes
its input after successful conversion. The PNG masters stay in this directory.

## Portrait showroom plate

`home-showroom@3x.png` is the unscaled 1254×1254 generated RGB original,
with an uncropped square presentation up to 418×418 logical pixels. The
runtime uses `public/feature-assets/race-lobby/home-showroom@3x.webp` at
1254×1254, exported from a disposable copy via PolyTool `towebp -c -q 86`.
The prompt used the two Home references for an empty navy glass atrium at
dusk, diagonal warm ceiling lighting, a distant skyline and a gloss floor,
with no car, people, labels or UI. The car remains the true equipped 3D model
in the existing renderer.
