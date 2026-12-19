# Button surfaces and focus

- Use `RaceLaunchButton.vue` for a standalone Start race action at any viewport size. It provides the shared `start.race` label and accessible name, the double chevron, and the face in `race-action-surfaces.css`. Keep each caller's ID, description, disabled state and handler; keep responsive placement separate. Daily, retry, next race, resume and ordinary practice exit retain their own labels and behavior rather than becoming Start race.

- Use one recognizable button face. Do not add a separate outline, frame, or background plate around a button or its parent just to announce focus, hover, or press.
- Keep a clear keyboard-only focus indicator **inside** the visible button. Rectangular or rounded buttons use the shared inset outline in `src/style.css`; a chamfered or clipped button lights the existing painted face rather than drawing an external rectangle. Retain a system-color inset outline in Forced Colors.
- Keep the hit target, keyboard order and accessible name intact; never remove focus without a readable replacement. Do not draw focus after pointer or touch input where the app suppresses it. For cases needing additional feedback, reuse the existing button component/styles and verify hover, keyboard and touch separately.
- Distinguish input focus from selected or enabled state, while keeping any status-only treatment inside the visible face. Exceptions for tutorial overlays and HUD layout edit targets are not button chrome.

- For bordered menu actions, use the shared `--ui-label-inline` and `--ui-label-block` spacing. On beveled or clipped buttons, measure each rendered text line against the painted face, not the rectangular hit box, and reserve space for the bevel and inset focus ring. Follow the responsive button-label rule in [CLAUDE.md](../../CLAUDE.md#ui-text-must-fit) for translation and device coverage.

- For a frosted button or actionable card, opt into `.motorsport-glass-surface` on the actual surface. Reuse its tint, edge, inset relief and blur; supply artwork through `--motorsport-glass-background` rather than styling a new glass plate. Keep reduced-transparency and forced-color fallbacks, and never clip existing corner tags such as Garage NEW.
- Keep one painted face for the same action across device widths. Breakpoints may change sizing and spacing, not swap its decorative texture. On fine pointers, brighten the inward edge on hover without moving the hit box; use a separate pressed treatment for touch.
