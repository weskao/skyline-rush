---
paths:
  - "src/desktop-button-hover.css"
  - "tests/motorsport-desktop-hover-browser.spec.js"
---

# Desktop button hover

- Put gap-fill in one desktop fine-pointer sheet; preserve working surface-specific hover.
- Change visual paint (rim, inset illumination, or the already clipped podium face), never
  bounds, clipping, action order, focus, or hit area. Selected, busy, inert and disabled
  controls keep their own state instead of borrowing an ordinary hover.
- Use system colors in forced colors; keyboard focus takes precedence over any dashed
  mouse indicator. No new hover animation is required, including under reduced motion.
- Verify genuine mouse movement and touch-primary input on live Home, dialogs, the
  Garage/workbench, and race results. A desktop-width touch device isn't a mouse.
