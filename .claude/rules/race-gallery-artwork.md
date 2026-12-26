---
paths:
  - "src/TrackChooser.vue"
  - "src/race-lobby*.ts"
  - "src/race-lobby.css"
  - "src/RaceModeGlyph.vue"
  - "src/ModeGalleryHeading.vue"
  - "src/mode-gallery-page.css"
  - "src/mode-gallery-workbench.css"
  - "src/motorsport-reference-finish.css"
  - "public/feature-assets/race-lobby/mode-icons/**"
  - "public/feature-assets/track-posters/**"
  - "tests/*mode*browser.spec.js"
  - "tests/*track*browser.spec.js"
  - "tests/gallery-surface-clarity-browser.spec.js"
---

# Race setup artwork and interactions

- Keep one real choice per mode, with a visible text label and independent selected and
  keyboard-focused states. Art is decorative; an image failure or forced colors must leave
  the label, a text or high-contrast fallback, and action available. Use 44px or larger touch targets.
- Give featured mode titles enough line height for the loaded font. Check the text range against the icon and tile on desktop, including when a title wraps.
  Check the full title band at both 1440 × 900 and 1920 × 1080. Use the grid gap to clear the icon without expanding the space between wrapped lines.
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
- Derive native 3× density from the painted photo at its largest expanded
  size; also check the default pose and the first restored category frame,
  without replaying selection motion. If one native render is too small,
  use independent registered native tiles with a reviewed overlap. Do not
  interpolate the old asset or shrink the approved layout just to pass density.
  Export with Polytool and keep the fallback panorama unchanged.

- On touch layouts, keep the selected route and the download/confirm action visible while
  the list scrolls. Test the longest progress/error text on a 568 × 320 landscape viewport
  while a transfer is held open. Decorative labels can yield space; do not hide progress,
  remove retry or make the primary action move. After dismissal, use a real touch gesture
  to check that another Home action (for example, Garage) is immediately reachable.


### Poster geometry

- Put angled or rounded silhouettes on decorative surfaces only. The real
  selection and independent download target retain normal rectangular hit boxes.
  Inset the underlying photo, the glyph, and the download control far enough
  to clear the slanted lower corner. Focus lights that same painted rim.
- Provide a bounded fallback for older engines and native focus/selection in
  forced colors. Do not skew, stretch, or rotate text or readable imagery
  just to obtain a diagonal frame.


### Compact selector backgrounds

- Reuse one small, low-contrast scene treatment behind related pages.
  It must not cover the track photo, live text or input. Supply the same
  readable layout with Forced Colors or a failed WebP request.
- Keep native 3× density at the largest painted size and use Polytool
  for WebP export. Keep bright points away from text; do not bake labels
  or actions into background art. Verify actual hit testing, not visibility
  alone, around pinned actions and a folded viewport's hinge.

### Explicit selection and finite motion

- Keyboard focus and a staged pick are separate. Directional focus leaves a
  fully visible choice in place; reveal an offscreen choice to the nearest
  useful edge. Center an explicit staged poster only when available scroll
  space allows it. Use one interruptible motion for expansion and scroll; let
  native wheel, drag and touch cancel it without a delayed snap.
- A selected card may replay one short, stationary rim pulse per explicit
  activation, including repeat activation. No sweeping light, looping glow,
  synthetic confirmation, or second interactive control. Keep the selection
  glyph centered inside the border treatment with a system-color fallback.
  Honor reduced motion, Comfort and VFX Off without suppressing selection.
- A category change is browsing, not a new pick. If the staged poster is in
  the new shelf, render its settled size and center it within the available
  scroll range on the first frame. Keep keyboard focus on the category and
  do not replay the rim or reveal. If the poster is filtered out, keep its
  staging, briefing, and download action; never pick another as a side effect.

## Race setup hierarchy

Keep full-screen race setup pages in the same visual family: full-width header,
44 px leading navigation target within safe insets, same text hierarchy and steel
surface, with completion in the trailing position or the respective action dock.
Give real descriptions and rules a padded, readable area; don't stretch a brief
into a mostly empty rail. Position featured artwork titles and icons inside
their painted card, and preserve each real action, selection and keyboard order.
Use a single amber selection treatment. An explicit pick can replay a brief edge
pulse, not a scanning shimmer; focus movement alone does not select a card. A
resize reveal and programmatic centering share one interruptible scroll motion.
Focus navigation reveals only what is offscreen; native wheel and touch take over. Use the race gallery artwork rules above
and verify long text, touch, forced colors, reduced motion and hinged panes.
