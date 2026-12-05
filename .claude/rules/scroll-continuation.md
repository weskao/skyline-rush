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
