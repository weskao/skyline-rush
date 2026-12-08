# Historical real-game screenshot review — 2026-12-02

Reviewed actual GitHub Actions screenshot ZIPs from [run 46801183402](https://github.com/weskao/skyline-rush/actions/runs/46801183402), commit `0dff42ab98c196dfa96b4f2a6e823c15d2ab34d9`. The run was cancelled after later pushes. These are historical software-WebGL screenshots, not a current-HEAD baseline or physical-device proof. Low-quality and viewport conditions are taken from each test, not inferred from screenshots. Some captures are intentionally quarter-scale, and several fallback-layout captures were taken during scenery loading.

| Artifact ID | Captures reviewed | Finding |
| --- | --- | --- |
| [15569222632](https://github.com/weskao/skyline-rush/actions/runs/46801183402/artifacts/15569222632) | 320x568, 390x844, 844x390, 1024x768, 1280x720 chooser (full CSS-resolution PNG) | Narrow cards visibly split SELECTED / LOCKED into fragments. The distance and state row competes with the map and the 44px download target. Desktop hierarchy and bottom action bar are clear; retain them. |
| [15569388460](https://github.com/weskao/skyline-rush/actions/runs/46801183402/artifacts/15569388460) | Five fallback HUD screenshots at desktop, portrait and short landscape (quarter-scale) | Speed/charge/position remain peripheral in the viewed racing captures. Loading captures are not proof of racing readability; tiny fallback/CJK glyphs cannot establish localized visual fidelity. |
| [15569724794](https://github.com/weskao/skyline-rush/actions/runs/46801183402/artifacts/15569724794) | Endless Neon and Canyon at 85km, desktop Aurora Photo | Real vehicle and road visible, speed placed at lower left. Downscaled night/day examples do not establish snow or full-size contrast. |
| [15570317149](https://github.com/weskao/skyline-rush/actions/runs/46801183402/artifacts/15570317149) | Desktop Garage Home and Flight at 1440x900 (quarter-scale) | Vehicle preview remains dominant; inspection controls on bottom rail and categories on right. No new camera or asset direction inferred. |
| [15570455578](https://github.com/weskao/skyline-rush/actions/runs/46801183402/artifacts/15570455578) | Phone Tokyo finish (98x211 screenshot) | Result metrics, reward card and action stack visible. Small capture and missing glyph rendering preclude typography acceptance. |

Also reviewed historical desktop Tokyo finish PNG (artifact 15542517391, run 46743421495, commit 8d663ee4a53251face886a52776f83865d588eb4). Neither screenshot is an original design reference.

## Corrective work

Compact cards now use a card-width container query (<=210 CSS px) to place the title and unbroken distance/status above the independent 44px map/download action row. This works for narrow landscape cards and narrow fold panes without depending on viewport width alone. Wide cards retain the previous layout. The real image assets, semantic states, download atlas, footer actions and scrolling remain unchanged.

Local Chromium source-rule fixture, six viewport/pane sizes x two locales x eight cards x six geometry checks: RED 540/576 -> GREEN 576/576. Sample 320x568 English card height 94 -> 113px; 390x844 88 -> 113px; 844x390 95 -> 115px. Wide 291px cards remain 104px tall. This is an extracted CSS fixture with fallback fonts and representative markup, not a fresh real-game screenshot. Existing horizontal-only download clearance guard updated to check actual text/action rectangle intersection in both axes, preserving the original non-overlap intent. New real-game regression captures both locales and verifies visible label integrity and 44px targets.

No new audio, graphics tier branch, WebGL object, animation or runtime dependency. The taller compact card is a deliberate readability tradeoff; the bounded scrollable dialog and sticky footer remain intact. Full latest-HEAD browser review, real-device screenshots, matched performance and original reference remain pending.
