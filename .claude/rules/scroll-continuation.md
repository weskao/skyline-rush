# Scroll continuation and photo readability

- Prefer the shared behavior in `src/scroll-cues.ts` and `src/scroll-cues.css`:
  use `data-scroll-cue` on the element that actually scrolls. Use the same rule
  for carousels, catalogs, settings/detail rails, picker popups, and other UI
  with offscreen choices. Do not mark canvas viewports or overflow used only
  for clipping. Keep navigation, state and controls in their original DOM.
- Hint only directions with more reachable content. Preserve a visible portion
  of the next card/row when layout permits. Keep native direct manipulation,
  focus, scrollbar and any existing browse buttons; a visual hint alone is not
  a new control. Leave the last item and any focused item fully readable.
- For a gallery with non-wrapping previous/next browse arrows, base availability
  on measured overflow at each edge. An unreachable arrow fades out in place
  and becomes non-interactive immediately; it fades back when useful. Keep
  its slot to avoid shifting content, remove it from the Tab order, and hand
  existing focus to a reachable visible control without selecting an item.
  If all content fits, both arrows are unavailable. Reduced motion, Comfort,
  VFX Off and forced colors bypass the fade. A cyclic stepper has no edge.
- Keep the effect local (typically 16–32 CSS px) and static; no permanent
  scrim, new smooth-scroll mechanism, motion, or outer button frame. Do not
  put a CSS mask around fixed descendants. Home uses the shared overlay variant.
- On compact Atlas photos, use the same midnight-blue hue as desktop, but end
  the gradient before the upper photo and put contrast under the live text.
  Keep the original art, independent map/download controls and forced-color
  fallback. Do not confuse the photo's contrast layer with the scroll cue.
- Verify behavior at both ends, when all content fits, after filter/resize and
  with keyboard focus; cover desktop, phone portrait and landscape, tablet
  and folded panes as appropriate. Test forced colors without relying on a fade.

## Shared cue contract

Use the shared `data-scroll-cue` on interactive scrollports, not a permanent
mask or dark panel. The cue follows the actual remaining overflow in each
direction and clears when all items fit or that edge reaches its end. Keep a
narrow fade, leave the visible part of the next item recognizable, retain native
wheel/touch/keyboard/scrollbar behavior, and never cover keyboard focus. Use
`data-scroll-cue="overlay"` for Home's scrollers that contain fixed controls:
the cosmetic sibling does not create a clipping context or take input. In
forced colors keep the native scrollbar. Test horizontal and vertical lists,
content/filter changes, both ends, phone rotation, tablet and folded panes.
For non-wrapping galleries with previous/next arrows, fade the unavailable
arrow out at its real content edge and back in when that direction is reachable.
Reserve its slot so neither arrow nor the layout jumps. While unavailable, remove
it from pointer and Tab navigation; if it holds focus, move focus to a reachable
control without changing selection or scrolling the page. Reduced motion,
Comfort, VFX Off and forced colors use an immediate change. Leave wrapping
camera, input, and other non-scroll steppers alone.
