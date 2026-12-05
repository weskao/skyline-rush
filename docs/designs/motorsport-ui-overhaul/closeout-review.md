# Motorsport UI: closeout evidence and remaining checks

This is a review of the playable feature branch, not approval of a release or a pixel-similarity score. The [original and supplemental boards](visual-overhaul-preview.html) describe the intended hierarchy; the live game shows real cars, scenery, inventory, race state and entitlements instead of sample values from the mockups.

## Review evidence

The [hosted source capture](https://github.com/weskao/skyline-rush/actions/runs/47518570706) on `c9dbb15` recorded all 12 surfaces for 11 of its 12 viewport/locale pairs. The browser-interaction job passed **41 checks**, including both simulated folds, focus and download retry. The visual capture failed before any 1920×1080 zh-TW images were taken because the first WebGL frame did not become available within the default assertion window. This leaves **12 missing captures**, separate from **74 viewport/locale/surface geometry flags** against the pinned preservation revision. The flags count layout changes, not how closely the artwork matches. The follow-up uses a fixture-only native first-frame allowance and still requires the engine to present a real frame. It reduces neither coverage requirements nor comparison tolerances.

The representative review below uses the actual candidate images at 1440×900 EN, 390×844 zh-TW, 844×390 EN and 820×1180 zh-TW. It also distinguishes changes made after those captures.

| Screen | What matches or remains intentional | Follow-up from this review |
| --- | --- | --- |
| Home | Real car is the focus, the central wordmark is gone, and Start remains the main action. The left/right briefings and toolbar are independent. The scene and body kit depend on the track and equipped car. | Recheck the largest desktop capture and physical touch devices; a phone-style viewport is not an iOS device. |
| Mode and Track | The selection color, distinct back/confirm controls, angled desktop posters, cover art, complete mobile briefing, and non-interchangeable download and confirm actions are present. These are fullscreen workspaces rather than the older inset windows. | The tall portrait Mode capture showed Done squeezed onto a second row. The follow-up restores the common single-row header, keeps Done on one line, and adds geometry checks to the existing EN and zh-TW browser suite. The desktop keyboard shelf and stable footer already passed the hosted interaction test. |
| Garage and Studio | Real vehicle preview, shared navigation, and inventory status are displayed. Studio retains the camera and effect controls. Short landscape and tablet show the driving preview rather than substituting the same photographic showroom everywhere. | Compare the remaining Garage tab interiors and real-device camera framing before accepting the full art target. |
| Countdown, race, and flight | The road stays central; the HUD retains live progress, position, speed, and charge. Countdown is a real held “3” capture, not text drawn over the screenshot. In-flight altitude and fuel stay live. | Evaluate the portrait and landscape HUD against their separate [reference boards](visual-overhaul-preview.html#color-board-race-hud-portrait), using the appropriate input and map configurations. |
| Pause | Continue is the warm primary action, with route, retry, and leave underneath. Two English portrait cases found old touch artwork behind the pause UI; the later fix hides the images when their group is hidden without removing the touch boxes. | The current fix passed six Chromium viewport/locale cases. Confirm it in the pending hosted capture; do not grade Pause against the unrelated live-race board. |
| Settings and Progress | The tab treatments, settings hierarchy, and pinned Done are present; short-height panels retain scroll instead of squeezing all control groups onto one screen. The visual matrix samples Settings; Progress and Cloud Save require their separate browser and emulator tests. | Keep full-size review of secondary Settings and Progress screens separate from the captured Audio tab. No live-account tests are required. |
| Ordinary and winning Results | Ordinary finish uses a timing summary and retry or next-track actions. Victories display the real medal and record. Portrait keeps the medal and receipt separated; short landscape retains its two-column layout. | Compare ordinary and winning results independently, including access to receipt details. Do not expect an ordinary finish to show victory art. |

## Closeout gate

- Do not interpret the browser interaction pass as a full scene review.
- Require a complete set of same-revision captures, then review the geometry-flagged screenshots against the applicable current boards. Record intended redesign differences separately from defects.
- Keep the actual-frame readiness requirement, capture scenes, and geometric thresholds unchanged. A fixture-only first-frame allowance is not a claim that production startup got faster.
- Keep physical-device verification and release sign-off open unless independently verified. The linked local and hosted Chromium runs do not provide that sign-off.
