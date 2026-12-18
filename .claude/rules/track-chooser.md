---
paths:
  - "src/race-select-ui.ts"
  - "src/race-lobby-ui.ts"
  - "src/track-chooser.css"
  - "src/track-gallery-focus.ts"
  - "src/track-pack-ui.ts"
  - "src/locales/ui-overhaul.ts"
  - "tests/track-chooser-states-browser.spec.js"
---

# Track chooser: selection, availability and Home previews

Every card in the chooser stays keyboard/touch selectable, including locked and Coming Soon maps.
The staged choice changes only the dialog until confirmation; cancel restores the current Home map.
After confirmation, show that map's matching Home artwork / live preview and remember the choice,
but never promote a locked or Coming Soon race to playable as a side effect.
Availability badge colors derive from explicit track state (selected / available / locked / preview),
not from aria-pressed, aria-current, or focus styling. Keep these status colors distinct and accessible.
Preview-only confirmation says Preview on Home; raceable confirmation says Confirm track.
Download & Select locks chooser controls and its same-document Back path while verifying assets.
Commit the map only after the chooser closes; a failed pack keeps the staged map and returns focus to Retry.
Plain download and Download All remain independently usable outside a selection transfer.
Desktop mouse or keyboard focus may center a track within the actual list bounds, without adding spacer cards.
Opening the chooser (every layout and pointer type) shows the staged track already centered on the first
frame, clamped at either end of the list, and gives it focus: one instant write through
`present()` in `src/track-gallery-focus.ts`, never a glide, a native `focus()` scroll or a sliding shelf
entrance. Guards: `tests/track-gallery-open-center.test.js`, `tests/track-gallery-focus-browser.spec.js`.
Keep keyboard travel separate from staging, keep touch scrolling native, and honor reduced motion.
Measure stationary targets once; track only real card width transitions during animated recentering.
When two widths settle at different times, bound the glide to the settled center instead of overshooting and backtracking.
Pause ambient poster motion during a glide, not the selection mark or the width transition.
Paint selection and action state before optional size estimates. Decode poster art asynchronously and
cancel stale size estimates when selection changes or the chooser closes; explicit downloads are separate.
On touch landscape, keep the selected route, status and confirmation in one independent rail.
Very short landscape and split-screen foldables keep their own footer, never a clipped rail.
In portrait keep the fixed bottom brief; do not duplicate native map or download targets.
Keep en / zh-TW labels and the selected card, footer state and action in sync.
Regress all 16 currently listed courses and mobile/desktop chooser interaction.
Forced colors suppress the dialog gradient. Keep an opaque system Canvas background so Home
text and controls cannot bleed through the chooser. Guard: `tests/track-chooser-states-browser.spec.js`.
Compact cards need intrinsic list row sizing. Let title and metadata rows fit their text above
the 44px action row. Settle the chooser animation before measuring hit boxes.
- The chooser's ambient backdrop lives in `src/track-chooser-ambient.css` as one `#track-chooser[open]::after` layer (z-index -2, pointer-events none, under the mobile atmosphere art). Keep it calm: low-alpha glows and faint speed lines, a transform-only drift of a few percent on a slow cycle, no blur or filters. It moves only under `prefers-reduced-motion: no-preference` with full effects; comfort, effects off, low quality, folds and forced colors stop or hide it, and it pauses while the shelf glides or the chooser leaves. Never animate the track list or posters for ambience. Guarded by `tests/track-chooser-ambient.test.js`.
- Grid track cards between phone portrait (portrait <= 540px) and the poster shelf (`TRACK_POSTER_SHELF`) take their art shade from `src/track-card-shade.css`: the phone portrait read (photo at about brightness .86) plus a light scrim from the left edge and the foot, where the copy sits, never a flat dim or a near-opaque band. The staged and hovered cards lift to near full brightness. Keep its media query in step with `TRACK_POSTER_SHELF`, and give it no `transition` (the compact grid owns the image's scale transition). Guarded by `tests/track-card-shade.test.js`.
