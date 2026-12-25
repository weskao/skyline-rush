---
paths:
  - "src/**/*.vue"
  - "src/**/*.css"
  - "src/**/*-ui.ts"
  - "src/**/*copy*.ts"
  - "src/i18n.ts"
  - "src/locales/**"
  - "src/release-notes*.ts"
  - "index.html"
  - "tests/**/*browser.spec.js"
---

# UI text must fit

Unless a specific requirement explicitly calls for overflow or truncation, keep every
visible label, value, badge and keyboard focus cue inside its intended visual container.
Measure each rendered line against the painted face, including angled or clipped corners,
not the rectangular hit box. Do not clip or obscure a neighboring control or cause
page-level horizontal scrolling. Keep touch targets at least 44 × 44 CSS px. Use the
shared label spacing tokens beyond any bevel or inset focus rim, on both axes; reserve
a separate gap and the full hover/press travel for icons. Let dynamic labels wrap and
the control grow, or reflow controls, before reducing readable space. Do not truncate,
squeeze, scale or shrink glyphs to make them fit.

Verify the longest English and Traditional Chinese strings, dynamic text and badges,
keyboard focus and enlarged copy at a restrictive viewport. Include the 320 CSS px phone
portrait baseline, short phone landscape, tablet, desktop, safe areas and both simulated
fold orientations where relevant. For changed compact controls, add a browser regression
that measures usable painted bounds and checks that adjacent controls remain hittable.
See [button surfaces and focus](button-focus-and-surfaces.md) for shared styling.
