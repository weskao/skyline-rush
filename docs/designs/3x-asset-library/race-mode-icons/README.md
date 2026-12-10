# Skyline Rush: race mode glyphs

Twelve original GPT-generated arcade cockpit symbols. Each began on a
1254 × 1254 native RGBA source sheet. Each full silhouette was cropped
with source bleed, downsampled and centered without upscaling on its
120 × 120 transparent PNG master. Runtime display is 40 × 40 CSS pixels;
the corresponding WebPs are under
`public/feature-assets/race-lobby/mode-icons/`.

The development environment could not install Polytool/cwebp. These WebPs
were encoded by Pillow's libwebp with a lossless alpha channel. The
decoded WebP alpha is byte-for-byte equal to the PNG master; all twelve
have at least 10 transparent pixels at alpha >16 on all sides. The game
keeps SVG fallback for missing art and forced colors.
