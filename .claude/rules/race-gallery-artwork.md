---
paths:
  - "src/TrackChooser.vue"
  - "src/race-lobby*.ts"
  - "src/race-lobby.css"
  - "src/RaceModeGlyph.vue"
  - "src/ModeGalleryHeading.vue"
  - "src/mode-gallery-workbench.css"
  - "src/motorsport-reference-finish.css"
  - "public/feature-assets/race-lobby/mode-icons/**"
  - "public/feature-assets/track-posters/**"
  - "tests/*mode*browser.spec.js"
  - "tests/*track*browser.spec.js"
---

# Race setup artwork and interactions

- Keep one real choice per mode, with a visible text label and independent selected and
  keyboard-focused states. Art is decorative; an image failure or forced colors must leave
  the label, vector fallback, and action available. Use 44px or larger touch targets.
- Keep the chooser's Back and Done in a solid, distinctly outlined header
  that remains usable while its choices scroll. Apply chamfered edges to the
  decorative bevel and face only, and keep the underlying native button paint
  transparent so its clipped corners do not expose a second rectangular rim.
- Separate choosing a mode from reading or editing its rules. Show the current mode and
  effective settings before optional details; make disclosures visibly actionable and keep
  mode-specific controls and reset behavior tied to the real rules. Closing the chooser must
  return focus to its opener. Verify keyboard, narrow touch, rotation, and short landscape.
  On short phones (include 320 × 568), verify the opener is touchable on first paint, the
  lower choices are reachable by a native swipe, and Back/Done stay reachable. Locator
  auto-scrolling does not prove any of these interactions.
- Use the [raster artwork rule](raster-artwork.md) for generated transparent icons, including
  the exact 3× dimensions, complete silhouette, alpha padding, and an auditable master.
  Check decoded assets inside the real gallery, not just the source contact sheet.
- A tall desktop-only track poster is a **separate derivative**, not a replacement for the
  canonical panorama in [track teaser artwork](track-teaser-artwork.md). Check actual
  desktop framing first. If it crops out the subject, use the approved source and preserve
  the track's recognizable focal landmarks, camera direction, and palette. Center-cropping
  everything or inventing unrelated scenery is not a repair. Keep the panorama byte-identical
  for mobile, folded layout, error fallback, and any Home/footer slots still designed for it.
- Switch only the artwork with a responsive picture source. Do not change the chooser grid,
  selection hit areas, locks, copy, or actions to fit a poster. Validate currentSrc, native
  dimensions, landscape fallback, and a visible focal point in screenshots at desktop
  1440 × 900 / 1920 × 1080 and touch 390 × 844 / 844 × 390.
