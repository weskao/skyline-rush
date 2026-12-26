---
paths:
  - "public/feature-assets/**"
  - "public/icons/**"
  - "public/whats-new/**"
  - "docs/designs/**"
  - "src/appearance.ts"
  - "src/Garage*.vue"
  - "src/garage-*.ts"
  - "src/*Store*.vue"
  - "src/*Reward*.vue"
  - "tests/garage-*browser.spec.js"
---

# Raster artwork: native 3x, uncropped, audited

## AI-generated images: always 3x

Any image produced by an AI generator must be rendered at **3x the size it is displayed at in
the project**: an asset shown at 10 × 20 px is generated at 30 × 60 px. Work out the display
size first, ask the generator for exactly 3x that size, and keep the 3x original as the
source file. Never upscale a smaller output to reach 3x.

## WebP conversion with Polytool

For requested `polytool towebp` conversions, work in a disposable directory containing
copies with unique output stems. Keep native masters in the source library. Run
`polytool towebp -c` with the quality appropriate to the artwork; confirm `cwebp` is
available first. [Polytool v6.1.0's converter](https://github.com/weskao/polytool/blob/4fdd4d9e6a2bd2bea987a00b5acc0c91dfa78727/src/polytool/towebp.py)
removes successfully encoded PNG/JPEG inputs and may exit zero after individual failures.
Before moving outputs into runtime assets, verify the expected file count, decode every
WebP, and check dimensions and alpha bounds when transparency is required.

## Mandatory raster icon completeness / anti-clipping gate

When adding or updating Garage, HUD, Store, Rewards or any other transparent icon artwork:
- Design the complete **uncropped** silhouette first; regenerate the source if any bottom edge,
  glow, shadow or decorative flourish is missing. CSS `object-fit: contain` cannot restore
  missing source pixels. Never present an upscaled crop as a repaired 3× original.
- When repairing an existing icon, **preserve its established art direction and identity**:
  original shape, 3D materials, hue, vividness, gradients, specular highlights and glow.
  Fix completeness and visual sharpness without replacing colorful illustrated source art
  with a simplified flat/vector icon set unless the user expressly requests that style.
  Review a side-by-side comparison against the original reference board at native 1×.
  For rich Store artwork, also regression-check color variety and vivid highlights;
  geometry/alpha margins alone cannot detect an unwanted style regression.
- Export true native 3× transparent WebP (or lossless master → WebP), with image dimensions
  exactly 3× the intended 1× CSS display. Keep editable masters in a documented source
  directory (`docs/designs/3x-asset-library/`). All runtime paths must respect Vite
  `import.meta.env.BASE_URL`.
- Audit real alpha bounds, not just image dimensions. For newly drawn 216×216 store icons,
  preserve at least 20 pixels of transparent safety margin on **each** edge at alpha >16/255;
  adjust the threshold for other image types if the design requires more space. Preserve
  the full glow, shadows, and lower tips in the source. Review on dark and light backgrounds.
- Use shared `GarageArtworkImage` / `GarageArtworkTile` where applicable, native 1× CSS
  sizes, `object-fit: contain`, a frame with at least 8 CSS px internal padding and the
  caption *below* the image. No `object-fit: cover`, fixed-height clipping, cropped filter
  shadows or overlapping captions.
- For **every** new/revised gallery icon, add a Playwright test verifying decoded natural
  dimensions, alpha pixel bounds using Canvas, image/frame/caption rectangles and no clipping
  at portrait 390×844, landscape 844×390 and desktop 1440×900. Preserve keyboard/touch,
  locale, fallback and store-preview-only controls. Capture actual browser screenshots.
- Garage trophy icons must remain 96×96 CSS pixels (native 288×288) even when Traditional
  Chinese labels narrow the landscape two-column cards. Do not allow `max-width:100%` to
  shrink them: keep sufficient inner card width and retain the strict real-browser test
  `tests/wave3-demo-artwork-browser.spec.js` at 844×390 zh-TW (the old failure drew 91px).
- Follow RED → GREEN → `make verify` → full exact-HEAD CI and actual visual review;
  programmatic alpha insets do not prove that the original silhouette is artistically complete.
  Do not call it accepted while any required test or manual review remains pending.

## Garage art in production builds

Keep shared car-picker and paint-card WebPs under `public/feature-assets/garage-public/`.
Show every car-picker thumbnail in a front three-quarter view with the nose pointing
toward the left edge. Flip a right-facing source horizontally before encoding the WebP.
Review the card beside the other cars in the Garage at display size to confirm the direction
and framing match.

The locked build removes the entire `garage-vfx-skins/` tree. Both mission boards use
the existing WebPs in `garage-rewards-and-missions/raster/`. Check the actual `dist`
image URLs and decode dimensions with `tests/garage-public-artwork-browser.spec.js`
on the default locked artifact and with `PLAYWRIGHT_PAGES=1` on the Pages trial artifact.

### Adding a Garage paint

- Add a stable ID to `PAINTS` in `src/appearance.ts` with its swatch color, material
  settings and unlock threshold. Add the matching `paint.<id>` label in English and
  Traditional Chinese. Keep existing IDs stable for saved equipment.
- Add the 960×510 WebP at `public/feature-assets/garage-public/paint-cards/<id>@3x.webp`.
  The shared Garage and Studio cards use that ID and show the catalog color and
  localized name when loading fails.
- Keep the release audit and browser checks driven by `PAINTS` so every new paint
  automatically enters both the locked and Pages trial checks.

## Collectible and wallet icons keep a 7% transparent border

- `tests/collectible-ui-browser.spec.js` requires every `collectible-ui/*.webp` and wallet `@3x.webp` to keep
  `floor(size × 0.07)` transparent pixels on each side. Feature-branch CI skips browser shards, so run that spec
  before an icon lands. Trap (2026-11-22): the restored coin (`eed7045f`) drew 9 px from its 144 px edge and
  turned develop's browser shard red (CI 44991368086). `tests/wave3-currency-assets.test.js` pins the shipped
  coin's sha256; a new coin passes the browser spec first, then updates that hash.

## Shared Garage paint artwork (all cars and finishes)

**Always use the same car and change only the body paint colors.** This applies
to every new or regenerated paint card in Garage and Studio, for all current
and future cars, including paints introduced with a new vehicle.

- Start every edit from the original [Coral card](../../public/feature-assets/garage-public/paint-cards/coral@3x.webp).
  Never generate a new car, use a showroom render or recolor a previous variant.
  Use the colors from `PAINTS` in `src/appearance.ts` (Matte Gray uses `#52575f`).
  For multicolor paints, apply the specified colors only to the painted panels.
- Compare against Coral before export. Keep the car model, silhouette, crop,
  camera, perspective, background, lighting, reflections, headlights, glass,
  wheels and trim unchanged. Reject any change outside the painted panels.
- Store exactly one shared native 960 × 510 (320 × 170 logical, 3×) WebP per paint
  ID under `public/feature-assets/garage-public/paint-cards/<id>@3x.webp`.
  Reuse `GaragePaintPreview.vue` and the shared catalog in Garage and Studio;
  artwork URLs must depend on paint ID, not car ID. Car-picker artwork is separate
  and may show the actual model. Do not duplicate a paint card per vehicle.
- Keep the actual 3D paint application shared across every selectable car, including
  future models. Preserve catalog color, material roughness, metalness and matte
  clearcoat behavior; switching cars must preserve the equipped finish and active
  preview. Do not change unlock or ownership rules to fix artwork.
- Follow the native 3× source, WebP conversion and verification requirements in
  `.claude/rules/raster-artwork.md` and the shared equipment requirements in
  `.claude/rules/garage-equipment.md`. Compare the revised card beside the existing
  collection at logical 1×; verify decoded dimensions, intact non-paint details,
  matching art direction, and preview/equip behavior on every selectable car in
  Garage and Studio on desktop, tablet, phone portrait and landscape. Keep actual
  browser screenshots and regression evidence; do not mark the artwork accepted
  until visual review and the required checks pass.
