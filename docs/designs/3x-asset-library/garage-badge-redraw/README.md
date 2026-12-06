# Garage badge and rarity redraw

Eleven editable 216 × 216 SVG masters for the Garage trial's **Badges and rarity**
reference gallery (72 × 72 CSS px). This is a display-only artwork change: it
does not grant inventory, rarity, ownership, equipment, timed events or purchases.

Rasterized with a transparent background at native size in Chromium. Converted
in a disposable folder via Polytool 6.1.0 `towebp -c -q 94` using cwebp 1.2.1.
The runtime WebPs are in `public/feature-assets/garage-vfx-skins/redrawn-badges/`;
the previous assets are retained as source/reference, not runtime fallbacks.
All new images decode with an alpha safety margin of at least 20 pixels on each
side at alpha > 16. No raster was upscaled. Copy the converted files only after
verifying every asset; Polytool deletes successfully converted inputs.
