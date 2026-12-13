# Tokyo Afterdark road signs

The road sign reference board provided the post, clamp and reverse-panel design. The original atlas and parametric Three.js model use the official Japanese silhouettes and symbols below. The concept board and official references supplied visual guidance only. The atlas uses artwork drawn specifically for the game.

| Sign | Japanese sign number |
| --- | --- |
| STOP and SLOW | 330-A and 329-A. STOP has white lettering on red. SLOW has blue lettering on a white center with a red border. Both plates are inverted triangles. |
| 30, 40 and 50 speed limits | 323. Blue numerals with a red ring. |
| One-way | 326-A. The mirrored versions point in the travel direction of the avenue as seen from either existing side street. |
| Pedestrian crossing | 407-A. An adult walking on a blue tapered pentagon marks the existing crosswalk. |
| No parking and no stopping | 316 and 315. A red slash and a red cross respectively. |
| Local direction boards | Blue general-road sign family. Bilingual straight-ahead directions name Tokyo Tower and the station farther along the game route. |
| Left/right curve, merging traffic and road works | 202, 210 and 213. Black pictograms on yellow diamonds point to the authored turn, Shortcut B rejoin and worksite approach. |

[MLIT sign illustrations](https://www.skr.mlit.go.jp/road/hyousiki/h_annai/roadsign/files/dourohyousikiichiran.pdf) · [NPA bilingual STOP and SLOW](https://www.npa.go.jp/hakusyo/h29/pdf/pdf/03_tokusyu.pdf#page=35) · [e-Gov road sign regulations](https://laws.e-gov.go.jp/law/335M50004002003/)

The scene streams a single indexed mesh and one 1024 × 1024 lossless WebP atlas for both sign art and hardware. Its shallow panel has a metal edge and rear face. Cylindrical posts, base plates, brackets and bolt heads use the same material. A low contribution from the atlas to the material’s emissive color keeps signs legible in night lighting. The signs are scenery. The existing street topology, racing lanes, rail underpass, fork markers and rules determine gameplay.

## Rebuild

Install Pillow with FreeType, libraqm and WebP support, and obtain [Noto Sans CJK JP Bold](https://github.com/notofonts/noto-cjk/blob/Sans2.004/Sans/OTF/Japanese/NotoSansCJKjp-Bold.otf) under the [SIL Open Font License](https://github.com/notofonts/noto-cjk/blob/Sans2.004/Sans/LICENSE). Pillow uses libraqm for the Japanese language tag. The checked-in atlas rebuilt byte-for-byte with Pillow 12.2.0, FreeType 2.14.3, libraqm 0.10.3, libwebp 1.6.0 and the font SHA-256 `e53dcb0dcb2922e45d01aae1ebd2f382bb81d4229b18b6b883bd170678af1f76`.

```sh
python3 assets-src/tokyo-road-signs/bake.py --font /path/to/NotoSansCJKjp-Bold.otf
node --test tests/tokyo-road-signs.test.js
```

To compare a test bake with the checked-in atlas, pass `--output` with a scratch path. Keep the atlas cell order and inset in sync with `src/tokyo-road-sign-model.ts` and `src/tokyo-road-sign-plan.ts`. If artwork changes, update the file size and SHA-256 in `src/tokyo-road-atlases.ts` for the downloadable Tokyo pack.
