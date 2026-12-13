# Concept fidelity: live implementation and review

Source: [the project's concept gallery](visual-overhaul-preview.html). Compare the
running game, not flattened mockups. Keep real cars, track art, localized controls,
race data, and input behavior. The gallery uses illustrative vehicles, scenery and
labels; matching the control hierarchy does not make its pixels equal to the game.

| Reference | What to compare in the running game | Remaining visual difference to review |
| --- | --- | --- |
| Desktop Home | Wordmark and persistent left briefing; car-centered stage; two right supports; beveled Start on the fixed action deck | Briefing's proportion; outdoor live Coast scene and equipped Roadster rather than the illustrated interior |
| Phone Home | Hero, Track and Mode rows, shortcut finish, Daily and Start stacked within the safe area; artwork must never block labels or taps | Smaller live car than the illustration; real Wallet and camera controls remain visible |
| Desktop / portrait / landscape race | Peripheral HUD, strong dial, readable speed, distinct fuel/Nitro/boost and reachable controls | Track and actual equipped vehicle change; depict real flight and input states rather than sample gauges |
| Track chooser | Tall cards with authored scene artwork, clear warm selection, separate ready action | Art, download states, and names reflect the actual catalog |
| Mode chooser | Three real featured modes (Classic, Time Attack and Elimination), supporting choices, native keyboard order, original racing art and a warm selected outline | Twelve real modes; keep accessibility and setup settings rather than imposing the concept's three examples |
| Garage / Studio | Large live preview, independent car dock and inactive steel controls; equipped status remains distinct from preview | Real vehicle and collection, not the illustrative garage car or invented stats |
| Pause / result | Strong real outcome and time, finish materials on the actual primary and secondary actions | Actual result, progression and cloud status; no placeholder rewards or art that implies a different outcome |

Primary and secondary depth styling is limited to backgrounds, borders and decorative
layers so rectangular hit targets, focus outlines, real state colors, orientation
rules and reduced motion remain intact. Review normal and forced colors. Validate
a wide desktop, a small phone plus tall portrait, phone landscape, both tablet
orientations and vertical and horizontal simulated folds. A simulated fold is a
software geometry test, not a claim of physical testing. Compare an exact-version
capture in both English and Traditional Chinese before declaring an item complete.

The [two new Home card images](../3x-asset-library/motorsport-home/README.md) depict the
checkered flag and asphalt grid only. No gameplay, text, currency, new draw pass or
static substitution for the live car was introduced.

The [featured mode scenes](../3x-asset-library/motorsport-modes/README.md) are cosmetic card artwork. Their CSS is limited to the visible, expanded, roomy pointer gallery; compact and high-contrast views stay lightweight.

### Follow-up: shared Mode and Track actions

The chooser screens use the same Back control material and warm completion
action. Track still distinguishes a missing download, an update, a retry,
and a ready selection. Featured Mode glyphs and titles gain contrast and
space without changing the track poster proportions or removing modes.
Treat the screenshots as layout evidence: a browser fixture verified the
ready-versus-download paint through an actual cached pack transition; separate
phone, tablet and simulated book-fold checks covered the existing layouts.

### Follow-up: real finish hierarchy

Classic Results give actual rank and finish time the strongest reading order,
with best time and the existing reward receipt secondary. Gold stays tied to
the existing genuine-victory outcome; ordinary results do not invent a prize.
The dock and race settlement are unchanged. Real Chromium traces checked the
narrow portrait and desktop/landscape completion and Retry flows, and a scoped
Neon recovery case asserts the third-place badge and authoritative finish time.

### Follow-up: stable phone cockpit

The default Classic phone layout keeps rank and the live clock together,
reserves the upper-right for the actual map and charge, and keeps the
lower-left dial in the same lane from countdown through flight. The larger
map has separate countdown clearance. Saved layouts, compact fallbacks,
Competitive HUD settings, folds, and desktop retain their existing paths.
Chromium verified 390 × 844 Large-map AUTO and 430 × 932 manual portrait,
plus 844 × 390 AUTO and 812 × 393 manual landscape, using real flight and
44px control separation. These are browser profiles, not physical devices.
