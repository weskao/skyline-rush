# Motorsport UI — source-level design audit

Reviewed against commit `da7b5ca427102b872a2a00589188ccaba96c57c7`. This is a static audit of the existing implementation, not a full-game screenshot or physical-device acceptance. The exact original visual reference is still unavailable; preserve the current Skyline Rush brand and use the existing source as the implementation baseline.

## Visual hierarchy and component inventory

| Surface | Existing typography / hierarchy | Layout / states | Finding and implementation decision |
| --- | --- | --- | --- |
| Home and mode selection | Avenir Next / Segoe UI body; Barlow Condensed display numerals; warm Start, cyan Garage, dark secondary navigation | Mode toggle 44px, options 44px via lobby override; compact layout on narrow or short screens; selected uses warm edge stripe; disabled Start has separate dark gradient and reason | Preserve the vehicle-led hierarchy. The original pressed state depended on gradient/shadow in forced colors; add a system-color border. Keyboard focus now travels without committing a selection. |
| Track selection | 22–34px condensed heading, 15px titles, 10px metadata; orange Select, cyan Download, violet Update, warm Retry | Applied `aria-current` and staged `aria-pressed` are independent; 48px CTA, 44px in short landscape, two-column footer below 580px container width | Keep the current transfer state in the sole primary CTA. Distinguish applied track with dashed border and preview with visible system-color check in forced colors. Review real artwork overlays and 320px label wrap on-device. |
| Racing HUD | 76px base speed numeral, 66px position, 10px speed unit, 22px race clock; stable three-digit speed slot | Peripheral HUD adapts to safe areas and fold panes. Fuel caption 7px and clock state 8px (smaller in some compact layouts); reduced-motion and comfort variants exist | The smallest labels remain readability risks on narrow devices; do not increase all labels blindly and obscure road. Existing speed outline, rank updates and phase-bound feedback remain. Validate on snow, night and bright road backgrounds. |
| Driving controls | 9px action labels, existing icon system, distinct NITRO/BOOST/FLY tokens | Rectangular hit areas with chamfered decorative artwork; shared size/opacity, safe-area placement and handedness; native input handlers | Preserve button geometry and player preferences. Evaluate minimum real tap targets at smallest size, both hands and both orientations. User opacity means fixed opaque-color ratios cannot establish in-race contrast. |
| Garage and Studio | Shared category navigation 12px bold, paint names 11–14px, equipped and locked labels | 44px category / equip targets; two-column paint grid; vehicle-first desktop and compact portrait/fold panes; selection independent of ownership | Use existing section navigation and artwork, not new 3D objects. Retain selected category in forced colors for collection and demo store. Need review card metadata over final artwork and actual orbit framing. |
| Pause, results and Progress | Condensed numeric metrics, 10px result labels after override; dark secondary actions, warm primary; history 13px summary and 15px time | Native result actions, portrait sticky action dock, short landscape grid, scrollable standings; history rows 60px minimum, adaptive column flow | Maintain single primary action, no duplicate receipts or new layout-changing animation. Earlier short landscape overflow regression passed four logged browser cases at 0dff42a; new HEAD still requires full CI. |
| Settings and shared dialogs | Settings title 20–28px, selected section warm stripe, plain 44px CloseButton and custom selects | Settings uses two-column layout, compact two/four-column section grid; native dialog semantics, keyboard-only focus ring via capture-phase input modality | Reuse CloseButton, existing custom selects, native dialog navigation; the imperative route-preview close remains a known component consistency exception, not migrated in this audit. Existing settings forced-colors rules are the reference for selected-state handling. |

## Palette contrast calculation

Calculated WCAG relative-luminance ratios from explicitly specified opaque foreground and background colors in the reviewed CSS. For gradients, report the minimum of listed endpoint ratios, not a claim about rendered pixels. Small enabled text target: 4.5:1. Disabled controls are reported for readability, not treated as a normative WCAG requirement. Transparent scene/HUD/thumbnail colors, filters, opacity and custom themes need browser screenshot and device review.

| Pair | Foreground | Background / endpoints | Minimum |
| --- | --- | --- | ---: |
| Mode unselected | #eef6f8 | #22384a | 11.07 |
| Mode selected | #fff3e8 | #533223 / #142b40 | 10.41 |
| Mode toggle | #edf7fb | #142b40 | 13.32 |
| Home secondary | #edf7fb | #1b3044 / #102132 | 12.43 |
| Primary token | #142333 | #ff9678 | 7.50 |
| Disabled Start | #aebfce | #26394a / #1b2b3a | 6.31 |
| Track Select | #102438 | #ffd1a9 / #ff9976 | 7.56 |
| Track Download | #102438 | #b7f5ff / #59cce9 | 8.44 |
| Track Update | #102438 | #ebd8ff / #bb9df6 | 6.96 |
| Track Retry | #102438 | #ffcfb9 / #ff948b | 7.41 |
| Track busy | #d8f5ff | #244d68 / #18364d | 7.89 |
| Settings body | #eff7fa | #0b1b2b | 16.05 |
| Settings section | #d8e8f1 | #182f44 / #102236 | 10.94 |
| Settings selected | #fff5ed | #51343b / #21364c | 10.26 |
| Garage category | #e1f0fb | #102a3d | 12.71 |
| Garage selected | #c6f9ff | #16475c | 8.80 |
| History body | #f4f0e9 | #142334 | 14.01 |
| History date, open | #ccd7e0 | #1b3044 | 9.25 |
| Nitro token | #ffe6a8 | #4a3510 | 9.48 |
| Boost token | #ffd9c4 | #52230f | 9.95 |
| Fly token | #d8f6ff | #1f4d66 | 8.02 |

## Shared design rules

- Use the existing brand tokens (`--accent`, `--blue`, `--nitro`, `--boost`, `--fly`) for action semantics; never repurpose ability colors for arbitrary decoration. Keep primary / secondary and selected / equipped / locked distinctions in text or state markers as well as color.
- Maintain the existing Barlow Condensed numeric hierarchy, CJK font fallback, localized labels, and 44px minimum action targets where specified by existing responsive rules. Check the smallest custom controls separately.
- Keep the keyboard outline and native focus order; system forced colors need persistent selected-state borders and markers, not decorative glows. A mode button arrow key moves focus, not selection; selection still uses the existing action.
- Reuse existing animations, comfort/reduced-motion rules and audio cues. The new forced-color rules are DOM-only, require no new animation, cue, dependency or graphics-quality branch. No GPU timing claim is made.
- Remaining visual acceptance: real WebGL screenshots of all surfaces at desktop, tablet, phone portrait/landscape and foldable sizes, EN/zh-TW; contrast against artwork; device taps and scroll; actual GPU/thermal measurements. Keep those separate TODO items open.

## Source locations

`src/style.css`, `src/race-lobby.css`, `src/track-chooser.css`, `src/garage-section-layout.css`, `src/garage-card-styles.css`, `src/settings-panel.css`, `src/touch-sprint-buttons.css`, `src/RaceSpeedometer.vue`, `src/HomeModePreview.vue`, `src/App.vue`, `src/SettingsPanel.vue`, `src/HistoryPanel.vue`, `src/CloseButton.vue`, `src/input-modality.ts`.
