# Home layout agreement and comparison

Use the two Home concepts in [the reference gallery](visual-overhaul-preview.html): desktop at
1440×900 and tall portrait at 390×844. Check EN and zh-TW on the same candidate, track (Coast),
equipped model, ready state, and graphics tier. Check 1280×720, 1920×1080, short portrait,
landscape and segmented layouts separately for behavior. Inspect a live frame after the camera settles;
a first-frame preview measures a moving lens, not the proposed hero layout.

Score each row once per layout: match only if both locales agree, otherwise gap or unverified.
Nine of the ten rows must match for a 90% **layout** rating. Disconnected shortcuts, unreadable copy,
touch targets smaller than 44 CSS px, a clipped hero or masked actions fail acceptance regardless of totals.
This is not pixel or illustration similarity. Do not recreate fictional currency, UI features, or vehicles.

| Criterion | Desktop reference | Tall portrait reference |
| --- | --- | --- |
| Composition | Compact masthead, left setup/shortcuts, a dominant central live vehicle, two right-hand cards, lower-edge navigation. | Compact masthead, clear live vehicle above the Track and Mode rows, followed by shortcuts, Daily and Start. |
| Proportion | Vehicle occupies a comparable share of the usable central stage; capture CSS bounds against the side rails. Rail and support cards do not become the hero. | Visible centered car with a comparable width and vertical share. Track, Mode, Daily and Start cover most of the safe width. |
| Hierarchy | Wordmark and selected race are recognizable. Support text and art stay secondary to the car and the one warm Start. | Selected track and mode read at a glance. The Daily playable action does not compete with Start. |
| Action placement | Actual Start lower right, shortcuts in a compact group, independent setup navigation and keyboard focus. | Actual Track → Mode → shortcuts → Daily → Start visual and focus order, without scrolling for the intended default view. |
| Readability and clearance | No logo/account, hero/rail or right-card overlap; decorative gradients do not intercept input. Track, Mode, settings, Garage and Start remain functional. | Wallet if present does not cover the mode preview, camera arrows paint above the dock, nothing covers the primary vehicle, core rows stay visible in both languages. |

**Initial candidate: not accepted.** Tests cover the actual desktop action deck, disclosure and portrait
Daily order. Additional Home-only camera exploration is not production evidence. Review the final bilingual,
settled before/current/concept images and record every mismatch here before reporting a percentage.

## Local High graphics review (2026-12-03)

Reviewed the actual, settled Coast Home in EN and zh-TW at 1440×900 and 390×844.
The screenshots are Chromium/SwiftShader at DPR 0.5, not a physical-device or release check.
The visible width below is an approximate measurement of the body in the screenshots;
the projected corner box deliberately includes additional clearance and is not the visible body.

| Check | Desktop | Tall portrait |
| --- | --- | --- |
| Composition | Matches: framing, left rail, two right cards and lower dock. | Matches: vehicle stays above the track, mode and action stack. |
| Proportion | **Gap:** visible body about 480/1440 px (33%) vs about 310/551 px (56%) in the concept. | **Gap:** about 230/390 px (59%) vs about 360/412 px (87%) in the concept. More breathing room, but not the same share. |
| Hierarchy | Matches: wordmark, actual vehicle, active track and orange Start lead. | Matches: track, mode and Start read distinctly; Daily remains secondary. |
| Action placement | Matches visually: actual Start lower right, shortcuts grouped on the other side. | Matches visually: Track → Mode → shortcuts → Daily → Start, with a separate real camera control. |
| Readability and clearance | Matches in captured states: both locales render inside the masthead and cards; car clears the panels. | Matches in captured states: mode card clears the car; the camera and all primary rows remain visible in both languages. |

Eight of ten layout checks matched in the initial local captures. **90% was not met in that candidate.** The photo framing
needs work, and exact-version behavioral, broader viewport and physical-device gates are separate.
The 1440×900 projected fit is about 669 CSS px wide and the 390×844 fit about 336 CSS px wide;
neither number is a similarity percentage. The acceptance priority is a larger *visible* car
without nudging its actual image behind the controls or changing the manual Drive and race cameras.

The two additional settled 1920×1080 High captures also cleared the left rail, Daily and Start.
The first tighter desktop side shot made the body larger, but its projected box extended to
y746 with the action deck starting at y730. The two tighter portrait shots intersected the
mode preview's lower edge. These comparisons were exploratory; none changed the shipped poses.
The next pass checks a raised desktop composition with shallower supporting cards and a phone
shot aimed below the mode preview. Preserve the real selected car, buttons and manual camera.

## Close-view Home: local layout passed 9/10

A settled High graphics capture directly measures the visible Roadster rather than the
projection envelope. Both languages were checked at the two reference sizes.

| Change | 1440×900 desktop | 390×844 tall portrait |
| --- | --- | --- |
| Visible body width | About 690 px (48%), up from 480 px (33%). Concept: 56%. The live car is now dominant within the center stage. | About 280 px (72%), up from 230 px (59%). Concept: 87%. This proportion is still a gap. |
| Clearance | The same camera arrows sit in the empty action-deck space instead of the car stage. The projected body clears the left rail by 34 px, Daily by at least 11 px and the deck by at least 21 px. | The full projected body clears Mode by about 20 px and Track by about 69 px. Portrait keeps the Track → Mode → shortcuts → Daily → Start order. |
| Other layout rows | Composition, hierarchy, action placement and readability hold. | Composition, hierarchy, action placement and readability hold. |

The desktop proportion now counts as a match: the car leads the composition inside the usable
central stage while retaining the functional side panels. The portrait proportion remains a gap.
This is a local **9/10 layout review**, not a pixel match, exact-branch CI result or device signoff.
The eight High browser scenes also cover both languages at 1920×1080 and the 360×800 / 480×960
phone edges. Nine interaction tests separately passed: bilingual Home placements, existing Daily
navigation, explicit camera fallback, Garage, orientation change and first live race optics.
Physical device and broader release evidence remain separate.


## Responsive automatic showroom framing

The car is the hero, not a fixed fraction of the device: the automatic Home
camera uses projected real model bounds and the clear bay left by the briefing,
camera controls, Start row, safe insets and hinge. Manual camera selections,
authored landmark compositions, races and Garage do not change. The target is
the largest complete silhouette that still leaves usable controls.

Direction reference: [Gran Turismo 7's car presentation in Brand Central](https://www.gran-turismo.com/us/gt7/manual/brandcentral/02).
No game screenshots, art or unfinished values were copied into runtime.

Measured with the same real vehicle, route and lens in Chromium WebGL: Roadster
at 568×320, 116→155 CSS px wide; Roadster at 820×1180, 354→725;
Crimson GT on a horizontal fold, 289→408 and entirely within the top pane.
Roadster on the vertical book fold, 141→164 and entirely within the right pane.
Alternate Crimson GT and Canyon Skyway also rendered with the new policy.
Matching these sizes does not certify a physical iOS/Android or folding device.

### Handheld button finish

Keep the existing Home action hierarchy across devices. Handheld Home uses a
thin highlight and a darker lower edge on the shared steel controls. Start
keeps its native target and bevel, with the amber glow and subtle checker
inlay on the left of the face instead of a second outer frame. Short landscape
uses a smaller glow and shallower shadow. The desktop, tall tablet, forced
colors, Airflow, and non-Home controls keep their own paints; no artwork, button
placement, input behavior, or visual baselines are replaced.

The book-fold version control has a dedicated slot below the action rail,
away from the hinge and Practice. Chromium reproduced the centered overlap
and verified the corrected control is inside one pane and separate from
Start and all three shortcuts. Folding was simulated, not physical hardware.
