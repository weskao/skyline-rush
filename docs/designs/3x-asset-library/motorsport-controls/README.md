# Motorsport control icon artwork

Two GPT Image sheets supplied the source artwork for this batch. These are colored, transparent raster cutouts, not traced SVGs. [Manifest](manifest.json) records each source cell or exact reference asset and the contracted CSS/native pixel dimensions. [PNG masters](png-masters.zip) are the exact 3× prepared source canvas for each asset, not enlarged thumbnails. The transparent sheets were separated at empty gutters, the full alpha shapes kept with insets, and the icons were downsampled without enlargement.

Runtime WebPs were encoded with Polytool 6.1.0 `towebp -c -q 94`, backed by cwebp, on a disposable copy of the PNG masters. Keep the masters unmodified. The runtime files live in `public/feature-assets/motorsport-icons/` and load through `import.meta.env.BASE_URL`.

Preserve the native button, translated names, focus and hit area. A decorative asset must not intercept clicks or be the accessible name. Allow text/glyph fallbacks in forced colors and on asset failure; keep data diagrams (course maps, telemetry and chart axes) as functional geometry rather than raster copies. Do not substitute the older SVG candidate board for these raster assets.

Settings, Airflow and the four Settings tabs use the [color follow-up originals](../../motorsport-ui-overhaul/color-followup-artwork.html). The original 96 px tiles remain unchanged; runtime copies are fitted to their existing 18, 22 or 24 CSS px controls with transparent insets.
