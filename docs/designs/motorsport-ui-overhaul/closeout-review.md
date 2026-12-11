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

### Native desktop and secondary-screen checks

- On the code published as [f8aaaed](https://github.com/weskao/skyline-rush/commit/f8aaaed86f06d9be3fd2b6f1f9ff0b4ba0618764), a separate Chromium capture at 1920×1080, DPR 1, and zh-TW completed all 12 real game surfaces, including Home, paused race, and both results states. This fills the missing desktop profile for the local visual review; it does not replace the hosted matrix or approve the preservation comparison. The same code revision passed [standard CI](https://github.com/weskao/skyline-rush/actions/runs/47525557406) and the [lifecycle run](https://github.com/weskao/skyline-rush/actions/runs/47525557412).
- The secondary Cloud Save fixture used test accounts and mock state only. Desktop failure/retry and signed-in Traditional Chinese phone panels at 320×568 and 844×390 passed, including status, sign-out, and the existing backup action. These checks do not stand in for the other Settings and Progress tabs.
- On the same locked production preview, four Chromium scenarios exercised every Settings and Progress tab on 1440×900 English desktop and 320×568 Traditional Chinese portrait. The 16 captured states cover Driving, Display/HUD, Audio, Language, History, Daily, Medals, and Cloud. In review, the tab and sticky controls remained legible and the content, rather than the whole shell, scrolled. The Daily list correctly differs by fixture records and locale; do not compare static scores in the concept.
- The native-art Garage loadout checks require the public trial build. The formal locked build intentionally substitutes a Coming Soon panel; a missing loadout element there is not an asset or paint regression. Trial screenshots and their results are recorded separately from formal production evidence.
- Six supplemental Settings and Progress Chromium scenarios covered a tablet, short landscape, and a simulated vertical fold. The Language selector's edge was clipped by about one CSS pixel in the fold. An 8px fold-only scroll inset made it fully reachable with the original hit and visibility assertions unchanged; the failed fold scenario passed on a rebuilt production preview. No other viewport behavior changed.
- The public-trial Garage matrix passed **12 Chromium cases**: six native-art and layout cases on desktop, short portrait and landscape in English and Traditional Chinese, and six navigation cases including tablet and both simulated fold directions. The test visits each tile to trigger its native lazy-loaded image, without lowering the geometry or artwork assertions.

### Full hosted comparison

- [65a4bc0 visual A/B](https://github.com/weskao/skyline-rush/actions/runs/47525053412) completed all captures with **zero missing cases/surfaces**. The preservation gate remained red with **81 geometry flags**. It explicitly requires review; expanded Mode/Track workspaces and the larger Settings panel are examples of deliberate redesign differences, but they do not clear other flags or replace owner approval. No baseline or tolerance was changed.
- On [f8aaaed](https://github.com/weskao/skyline-rush/commit/f8aaaed86f06d9be3fd2b6f1f9ff0b4ba0618764), [performance A/B](https://github.com/weskao/skyline-rush/actions/runs/47525557417) passed. Its [visual A/B](https://github.com/weskao/skyline-rush/actions/runs/47525557496) is separate.


The [f8aaaed comparison](https://github.com/weskao/skyline-rush/actions/runs/47525557496) reproduced that split: **144 candidate screens**, **43 hosted compact, fold and cover interaction checks passed**, **0 original-redesign flags**, and **81 preservation flags**. The [comparison sheets](https://github.com/weskao/skyline-rush/actions/runs/47525557496/artifacts/15938938718) and logged bounds were reviewed by group:

| Flagged screens | Cases | Review notes |
| --- | ---: | --- |
| Mode and Track | 24 | Full-screen browsing, the mobile Mode header, the lower Track confirmation area, and the user-requested mode positions differ from the inset references. The larger stage is intentional. |
| Settings | 12 | The larger panel separates navigation, content, and Done; scrolling is in the inner content. The subsequent fold-only inset corrects a clipped Language field without shrinking other controls. |
| Live race and countdown | 16 | The live speed number is wider within the new gauge. The countdown uses a separate 0-speed layout, preserving the countdown label and the view ahead rather than forcing the live pointer composition during the 3. |
| Studio and Pause | 9 | The Studio back button changes width but stays 44px tall. The shorter English Pause heading and more spacious landscape retry button change measured height. |
| Victory and ordinary Results | 20 | Full-screen Results reserves space for the map, toolbar and receipt. The ordinary result deliberately does not copy the victory trophy. Desktop sheets exposed a real defect: the ending speed and charge remained visible through the backdrop. |

The preservation result is not a measure of similarity to the concept art. The thresholds and independent references remain unchanged; the review does not approve a release or substitute for a device test.

The Results fix hides the finished race’s driving-only telemetry footer, not the world, toolbar or course map. A desktop playthrough reproduced the visible stale footer before the change. The focused ordinary-result regression passed on 1440×900 desktop, 844×390 landscape and 320×568 portrait: results and course map remain usable, and Retry restores the same live gauge. No countdown, pause, or racing layout changed.

The separate victory check passed on a portrait tablet and both simulated fold directions (3/3). The fold fixture captures through the same native device session so screenshots preserve the hinge override; the tabletop reward and Retry are checked after the player-equivalent scroll, and Settings is checked after opening. The configured margins, result route map, reward disclosure, Settings focus return, and real Retry stay covered.

The native-DPR Results follow-up captured ordinary and victory states on 1440×900 English desktop plus 390×844 portrait and 844×390 landscape in Traditional Chinese. It confirmed that the stale HUD numbers are absent with the world, map and actions intact. The compact timing cards exposed a second, focused readability issue: their label box began only one CSS pixel inside the upper border on both phone layouts. The existing card rule now adds a 4px inset without changing desktop or fold layouts. The ordinary-result browser test asserts room above each label, and the victory/receipt tests still exercise the route map, dock and Retry.

[The cbe638d hosted comparison](https://github.com/weskao/skyline-rush/actions/runs/47548043369) captured all 144 images (12 surfaces, six viewport sizes, two locales). The 43 compact/fold/cover interaction tests passed, as did standard CI, lifecycle and performance. The original-redesign comparison found no structural flags. Preservation still reported 81 against the pinned older layout; no cases were added or cleared. The only changes to the logged flagged geometry since 08cad92 were eight phone Results cases (both phone orientations and languages, ordinary and victory), consistent with the timing-card inset. The preservation gate was not passed or altered.

The [exact captured phone Results](https://github.com/weskao/skyline-rush/actions/runs/47548043369/artifacts/15947531756) also exposed an avoidable wrap in the English “Next · Neon Downtown” action. The portrait dock now uses the available label width, leaves padding around the text, and can grow if a long track name truly needs another line. The case uses the real unlocked Neon track and requires the button to start it. Desktop, landscape, folded Results and the separate Next Stage action keep their existing styles and behavior.

### Current branch acceptance (2026-12-07)

The `c3008f0` runtime is the basis of this checkpoint. It supersedes the incomplete capture counts above without changing any baseline, tolerance, or original design reference.

| Check | Result on `c3008f0` |
| --- | --- |
| Standard GitHub CI | [Passed](https://github.com/weskao/skyline-rush/actions/runs/47732499996): 4,291 unit tests passed, four skipped. The push used the focused feature-branch gate. |
| Browser interaction | [57 checks passed](https://github.com/weskao/skyline-rush/actions/runs/47732499960/job/146344886898), including the reorganized Settings across six layouts. A separate local Chromium run passed 12 keyboard/HUD cases and both current-API simulated hinge cases. These were not physical-device checks. |
| Performance and lifecycle | [Performance](https://github.com/weskao/skyline-rush/actions/runs/47732499866) and [lifecycle](https://github.com/weskao/skyline-rush/actions/runs/47732499869) passed. |
| Visual capture and reference comparison | [144/144 captures](https://github.com/weskao/skyline-rush/actions/runs/47732499960/job/146381654318), no missing surfaces or original-design structural flags. This is not a pixel-similarity rating. |
| Preservation comparison | 26 cases are still flagged against the older layout. Compared with `77d455d`, the eight additional cases come from `#settings-audio`; the other HUD and Settings geometry flags were already present. The Audio region at 844×390 shrank from about 376 to 176 CSS px and now shows both channel controls without scrolling in the initial view. Scope and approve any baseline update separately. |
| Full browser and World Tour checks | Run the repository's existing full-regression gate for the feature branch and keep the result separate from focused CI. |
| Physical devices | Not yet verified. Check actual short-landscape Safari paint, Settings dropdown, Pause/Resume, and rotation separately from Chromium simulations. |

Keep HUD and Flight matched to their corresponding viewport and state, and Settings changes matched to the actual content (Audio, Display, Driving, or Language). Do not replace the older preservation baseline as a shortcut for reviewing its flagged elements.

The flagged set was also manually reviewed at matching viewport and locale: 12 Race, 2 Flight, and 12 Settings captures. The Race/Flight flags come from the unified gauge housing, number block, and ticks; the 320 px views now use the same face rather than the previous number-only treatment. Different race times, speeds, opponent poses, and live course scenery are not UI regressions. The Settings flags correspond to the compact Audio rows and the resized phone shell. In visual review the narrow English Language tab had a distinct readability issue not captured by those geometry flags: it split the single word across two lines at 320 × 568. The narrow four-tab rail now gives Language room from the shorter Audio tab without reducing text size or any 44 px hit target. The browser test checks an unbroken label with additional font-width headroom and still exercises the full Settings flow. No review baseline or tolerance has been changed.
