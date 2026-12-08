# Current reference review

Authority: all 15 images embedded in [the preview](visual-overhaul-preview.html), reread
directly. The nine individually titled designs are the acceptance targets. The
two overview boards clarify how the designs fit together. The four historical
Coast, Tokyo, Garage and results renders below the boards show earlier game
scenes, not design targets or evidence the current version passes. No earlier
checklist completion or percentage is counted here.

| Individual reference | Visible target | Next exact comparison |
| --- | --- | --- |
| Desktop Home | Compact wordmark and navigation rail, center car, two supporting cards, beveled orange Start | Compare rail share, occupied hero width and warm lighting separately; the existing Coast and equipped vehicle are real game content. |
| Desktop Track selection | Low header, four cinematic cards and a slim bottom briefing, highly visible selected card | The wide gallery has six real environment filters, slanted poster frames and the staged route’s localized briefing. Route art and pack states remain real rather than copying decorative content from the mockup. |
| Desktop Garage | Dark showroom, large car to the right of the mini specification panel, separate low car dock | Wide Garage defaults to a live front-quarter showroom with real car status at left. Road camera selection and Studio remain separate; the actual stage architecture and vehicle art still differ. |
| Desktop Racing HUD | Rank board high left, clock high right, a circular map low left, clear road and lower speed arc/charge | The circular live map and elapsed clock now occupy the concept’s corners at 1440×900. The charge placement, rank-board layout and lighting still differ. |
| Desktop Results | Big result and time, gold winner accent only when earned, metrics and clear navigation buttons | Desktop victory adds a generated transparent racer and prioritizes real place and time. The ordinary finish has no celebratory art. Wide victories with a next route use a bottom action rail; receipt values keep their real structure. Short, ordinary and forced-colors layouts retain their previous navigation. |
| Desktop Game modes | Classic Race, Time Attack and Elimination lead in that order; cinematic art and a warm active border | The real lead cards use three deferred 3× assets and tilted frames. The gallery adds a localized back/title and current mode summary; preserve all 12 real modes. |
| Phone Portrait Home | Full-width centered car, two large route/mode bars, 3 shortcuts, Daily then slanted Start | Tall phones use the double-line slanted brand. Eligible narrow portrait Coast showcases now place the selected live 3D car over an art-directed WebP showroom and expand the track/mode controls below it. Wider, folded, explicit-camera and accessible fallback views keep the road. The model and lighting still differ from the mockup. |
| Phone Portrait HUD | Top-edge position and clock, upper-right map, low central speed/charge and separated, reachable controls | Compare map, speed, charge and full touch hit targets with both AUTO and manual input. |
| Phone Landscape HUD | Upper-left map and position, top progress/time, speed/charge on right, steering low left and pedal low right | The actual map can now use a measured left-side slot on the roomier classic landscape view. Shorter, blocked, and special layouts keep the toolbar-side map. The live clock uses the freed right slot; the timing bar and steering composition still differ. |

Tablet portrait/landscape and the two fold orientations have no unique mockup in
the preview. Apply the same visual language but validate them as distinct
layouts. Keep the update unaccepted for any unverified target. Structural fit,
visual appearance, browser emulation and physical devices are separate
verification levels. An automated screenshot does not imply pixel fidelity.

## Fold and race validation notes

- A Chromium CDP reproduction moved a vertical hinge within the same 844×390
  viewport. The browser had updated the hinge while the cached UI bounds were
  unchanged. The native regression now passes with the CSS geometry observer:
  the controls remained reachable on both split layouts and the state cleared
  on unfolding. This is browser emulation, not physical hardware.
- The original wide race concept placed the map in the lower left. The latest
  upper-right map direction takes precedence: Free at 1440×900 and Time Attack
  at 1920×1080 now stack the live map below the clock and toolbar. Chromium
  captures verified the caption, separation from instruments, and existing
  Classic Hybrid/Competitive clearance. Compact, folded and Tutorial positions
  stay unchanged. This is layout evidence, not a claim that the scene or the
  whole dashboard matches the night-city concept pixel for pixel.

## Desktop victory artwork

- Before: the large outcome phrase dominated; the rank and times shared uniform
  cells, and the composition lacked a racer. After: the left art, central rank
  and time, and right live receipt occupy separate columns. The artwork is
  decorative, with no baked text, awards, labels or statistics.
- The desktop browser replayed a seeded win and an ordinary finish through real
  game settlement. The WebP was not requested on Home, rendered only for the true
  victory and decoded at 1020 × 1320; positions, times, and actions stayed visible.
  This is browser evidence for the English desktop path, not physical-device or
  pixel-match certification.

## Phone landscape map

- The manual-button 844 × 390 browser run captured the live map on the left
  after GO. It kept the real distance caption and cleared the actual touch
  controls, rank, other HUD instruments, and forward view. The real clock fits
  in the former right map slot. Resizing to 740 × 360 returns both instruments
  to their fallback slots and enlarging restores the wide layout. Pausing
  restores the map on the right, and the course preview remains operable.
- Candidate geometry uses the existing feedback placement path, not a new game
  loop or a duplicate map. It leaves the standard location in place if it cannot
  fit a left slot without overlapping obstacles. This does not certify actual
  phone safe-area placement or solve the rest of the concept's HUD differences.

## Desktop Garage presentation

- The wide, nonfolded default presents the real vehicle from the front quarter
  at right, on the existing 3D stage. The left rail uses the real equipped or
  previewed selection; all cars share a simulation, so no fictional ratings
  are added. The showroom uses the same canvas and renderer as the road and
  Studio and leaves an explicit road camera choice available.
- At 1440 × 900, the current browser build passed the live framing, locked car
  preview, Garage dock, Studio return, and first race flows. Desktop layout
  and actual panorama changes remain distinct from pixel fidelity. High-DPI
  GPU quality and physical display quality remain separate validation targets.
- Traditional Chinese geometry was also checked at 1200 × 760 and 1920 × 1080:
  both actual GLB instances fit after the car swap. Bounds measure only meshes
  visible to the camera, not the hidden fallback car. At 820 × 1180 touch the
  compact layout kept the established view without the desktop-only rail.

## Tall phone Home silhouette

- Only the automatic tall-portrait Coast preview parks the live car on the
  road and lifts it into an uncluttered section below the masthead. The mode
  description remains visible; its decorative diagram and duplicated rules
  do not sit in front of the car on this specific view.
- The 390 × 844 browser recorded the car, its real wheel pose, and the Start
  target in both languages without overlap. The track and mode controls,
  phone landscape and explicit camera choices keep their prior behavior.
- The tighter lens was checked against the same visible GLB vertices before
  and after at 390 × 844: the car occupies about 71% and 80% of the viewport
  width respectively. This is one geometry measurement, not a similarity
  score. Browser runs at 360 and 480 pixels wide also keep the full car and
  controls visible. The 360-wide Daily title and its action are separated.
  Pickup markers stay out of the automatic portrait preview only and are
  visible again in the actual race.

## Desktop victory action rail

- In a wide victory, the same choose, progress, retry and next controls sit
  at the bottom, with Next on the right and the real reward receipt above.
  Beveled artwork is clipped separately from rectangular inputs and focus.
- Both languages exercised a seeded victory and ordinary finish through real
  browser settlement. Shortcut geometry, Tab order, and confirm-focus
  restoration after resizing were checked; compact and ordinary layouts did
  not acquire the rail.

## Track environment browsing

- All six environment filters use the existing cards and do not change the
  currently applied or staged route or install anything. The focused chip
  returns keyboard focus to the staged card when the narrow UI hides the
  filters. The narrow layout always shows all cards.
- Browser interaction passed in English and Traditional Chinese, including
  filtering, keyboard End, resizing, Escape, and reopening. Locked, playable,
  preview-only and pack actions retain their independent state.

- The native full-size card and independent download/map hit areas are not
  clipped to the painted poster. A warm bevel follows the staged choice;
  an applied-but-not-staged route retains a cool rim. The footer shows the
  localized note for that staged route while the gallery scrolls and filters.
  The compact layout does not add a briefing line. Forced colors do not
  use the decorative paint.

## Phone portrait masthead

The tall-phone masthead uses the existing localized Home link and wordmark:
two lines, slanted dark steel and orange trim. Browser touch runs at 360 × 800,
390 × 844 and 480 × 932 confirmed the utility hit areas, separate wallet and
briefing, Settings open and close, and fallback on rotation and forced colors.
The car art and stage remain the actual game scene, not a rendered mockup.

## Desktop cockpit circular map

At the existing wide pointer breakpoint, a painted circular housing sits behind the
same live route SVG, with a separately reserved distance caption. A complete
centered drawing fits within the ring; no route or marker is clipped to produce
the round shape. The default-size browser run passed in both locales and verified
distance and trail growth, both HUD modes, and the existing compact and forced-color
fallback. Physical devices and GPU performance were not part of this run.

### Portrait showroom briefing

The color-managed room plate does not change the equipped car, park the renderer
in a separate mode, or replace the race with an image. At 390 × 844, the taller
track and mode areas move the top of the track card from about 439 to 377 CSS px.
The measured live car still clears it by about 53 px. At 360 × 800 the current
live body leaves about 31 px above the track card. These are geometry readings on
the project renderer, not pixel-fidelity or physical-device certification.

## Portrait race instruments

Tall, nonfolded phones use a round housing around the same real route SVG and
keep the selected map scope and the distance row. The wide desktop and the compact
or forced-color fallbacks retain their own geometry. The lower speed instrument
adds a dark rounded plate and brighter active segments while preserving the
size of the existing touch targets; sprint and debuff colors still come from
their live states. Chromium checks covered both languages on 390×844 and
portrait/landscape cockpit regressions. This does not verify physical touch
areas or match the concept's full action-row layout.

The elapsed-time readout sits above the route on tall touch portraits rather
than competing with the rank block. A taller phone with button steering uses
the same real actions in two rows: Nitro/Boost/Fly above and steering/pedals
below. Boost and Fly deliberately remain adjacent for the existing touch
handoff, rather than inserting Nitro between them as in the static artwork.
AUTO keeps the action row stable and frees the hidden gas slot for Brake.
Hand mirroring, custom placements, short displays, folded displays and
forced colors retain their own handling. Real Chromium pointer holds and
releases were checked at 360, 390 and 480 pixels wide; this is not a physical
device certification.

## Desktop Home composition

On fine-pointer desktops from 1200 CSS px, the briefing rail has a smaller
width cap, sizes to its content and still scrolls if the controls need more
room. At 1440 px its measured footprint shrank from about 403 × 600 to
288 × 469 CSS px without moving the action deck. The automatic Coast opening
now poses the live car on the pavement and does not draw the large Nitro
pickup markers through this presentation. Explicit views and the normal race
camera are unchanged. Chromium checked both Home locales, the real model and
the transition to the race. The outdoor scene is still distinct from the
concept's indoor showroom.

### Desktop glass showroom

The automatic desktop Coast hero can use the existing renderer's showroom
layer: a warm window, charcoal ceiling and broad floor frame the equipped 3D
car. The city through the window is a 2172 × 723 original-pixel WebP (a
one-row crop of the generated 2172 × 724 input, never enlarged), converted
with PolyTool's `towebp -c -q 84`. It is 47,686 bytes and occupies at most
724 × 241 CSS px. Architectural panels, floor and reflections are drawn in
the shader rather than baked into a game mockup. The leftward optical
adjustment is limited to the automatic widescreen hero, never the explicit
Drive view or the race lens. A 1440 × 900 Chromium check measured the full
model clear of the real briefing and confirmed direct Start returned the
same canvas to the live route. Reduced-data mode, forced colors, and an
unavailable image leave the road and Start usable.

### Desktop classic standings and Nitro

A wide, fine-pointer Classic cockpit stacks the existing position and all
eight real standings rows along the left, with a cyan highlight on the live
player row. The central road messages, circular map and elapsed clock keep
their independent places. The lower Nitro meter is the same accessible
three-charge instrument, moved between map and speed, with illuminated
angled segments; the remaining flight telemetry stays at the right.
Chromium exercised a 1.5-charge state (one full segment, one half, one empty)
and retained the exact meter reading with forced-colors enabled. Short,
touch, folded and forced-color layouts retain the existing readout layout.
The treatment does not apply to other race modes.

The wide Classic speed display now sits in a rounded, shaded housing with
warm marks at the last few inactive ticks. This is only paint: the existing
live number, needle, 24 ticks and their angle relationship are unchanged.
Chromium captured the running dial after GO and confirmed the housing is
removed with forced colors while the same speedometer remains readable.

### Roomy phone landscape progress shelf

The real Classic course percentage sits across the top when the measured
left-map and right-clock layout is active. It uses the same simulated
distance and course length as the existing accessible distance caption.
Chromium showed a seeded 42% in Traditional Chinese at 844 × 390 without
overlapping the toolbar or elapsed time; at 740 × 360 the new shelf is
removed and the distance caption remains. No race-control placement was
changed.

### Desktop track gallery header and filter shelf

The wide, fine-pointer chooser places the existing Back action to the left of
its title, and six wider environment filters above the real track posters.
Keyboard filtering never changes the active or staged track; the real
download, lock and confirmation states remain unchanged. The 390px touch
chooser retains its close cross and returns focus to its opener.

#### Native gallery teaser sources

Each of the ten shipped race routes has a dedicated portrait WebP in
`public/feature-assets/track-posters/`. These are newly composed illustrations
based on each route's existing panorama, not panoramas scaled up or captures
of live gameplay. Nine sources are 1024 × 1536 pixels; Cosmic is 992 × 1586.
The native PNG sizes were kept during conversion with PolyTool `towebp`.
The wide gallery uses the portraits at 1200 × 701 and up when not spanning a
hinge. Compact and folded galleries, the Home preview, the selection briefing
and track asset lifecycle still use the original 1136 × 410 JPGs. A failed
portrait request also returns to the original panorama. All art remains
decorative; names, maps, lock/download state and selectable hit targets remain
native controls.

### Touch tablet portrait Home

In the published browser build, the 820 × 1180 Home briefing started at
174 CSS px and sat in front of the live car stage. The tablet composition
moves Track/Mode/Daily and the native Start/navigation dock below the real
car, keeps status and resources up top, and anchors the camera control to
the deck without covering the track title. The same Mode and Track controls
remain usable; no replica UI or duplicate scene is drawn. Local browser checks
covered 768 × 1024, 820 × 1180, and 1024 × 1366 with actual touch camera
changes, Mode and Track actions, and racing entry. Phone, folded and
landscape layouts are outside this composition. Physical tablet acceptance
remains unverified.

The same tablet cockpit now uses the real 24-tick speedometer arc. The measured
820 × 1180 touch browser view retained its separate 44px+ steering and action
targets, with no overlap between them and the gauge. The evidence is a real
race screenshot taken after the start prompt cleared, not a physical-device test.

### Touch tablet landscape racing

The shared measured cockpit can now move the real map below the left rank
and place the timer and arched speed instrument above the right ability shelf.
The top shelf uses live course progress and does not cover the route name.
An inactive Airflow panel no longer occupies that slot; enabling actual Airflow
still reserves its visible space. The 1024 × 768 and 1180 × 820 browser checks
covered separate native 44px controls, the clear driving line, Airflow
avoidance, pause and resume. The compact phone test still reads the real
42% from the same course state. This is responsive browser evidence, not
physical acceptance or a similarity score.

### Wide desktop victory emphasis

The reference uses the winning position as its main visual. At 1440 × 900, the
real result now uses a larger rank with an authored scalable gold laurel on
each side. It still reads the same live position, time, reward receipt and
best record. The graphic is decorative, starts loading only for a genuine
wide desktop victory, and stays absent on an ordinary finish. English and
Traditional Chinese browser runs covered both outcomes, the sign-in prompt,
the existing full-size result actions, and focus across a compact resize.

### Detached desktop Home actions

The wide, tall, fine-pointer Home now has separate shortcut, camera and Start
plates instead of one opaque band. At 1440 × 900 the controls sit about
42 CSS px lower, and the empty strip no longer intercepts pointer input. The
actions retain their native hit targets and keyboard order. The compact,
forced-colors, explicit Airflow, folded and blocked-route layouts keep their
previous treatment. English and Traditional Chinese browser runs covered the
action geometry, keyboard flow, car clearance and race entry. The car model,
lighting and briefing contents still differ from the concept.

### Wider desktop mode plates

The wide fine-pointer gallery gives the three lead modes more of the stage.
At 1440 × 900 it grew from about 948 CSS px to at least 1135 px while keeping
the native track and Start controls outside it. All 12 modes remain selectable
and keyboard ordered. The three illustrations use the existing deferred 3×
files. Browser checks covered both languages, keyboard selection and focus,
1280-pixel and forced-colors fallback, and all three portrait tablet sizes.
The other mode rows still scroll below the primary choices; this is not an
edge-to-edge replica of the concept.

The second visual pass adds a dark diagonal steel stage, a warm chevron at
the genuine mode description, and a brighter, higher artwork crop within the
same three slanted plates. It reuses the existing deferred WebPs; neither
the native modes nor the compact and forced-colors layouts require new
artwork or interaction. At 1440 × 900 the stronger car silhouettes and
diagonal accents are visible in both locales, while the extra mode rows,
actual track content and readable localized labels intentionally remain.

### Round phone landscape radar

At 844 × 390 the existing measured left dock now paints a round face around
the same route drawing. It keeps the distance in a separate row and does
not change the dock's occupied rectangle, steering, or clock. The browser
check preserves the right-side fallback on a shorter display or while
paused, and removes the decorative face in forced colors. A second
raster-light Chromium run passed the live progress shelf, three portrait
touch sizes, and both touch tablet landscape layouts. This does not verify
real phone fonts, reach, or thermal behavior.

## December 5 interaction follow-up (Taipei)

The [paired artboards](interaction-compositions.html) draw the intended
surfaces before implementation. This review distinguishes the playable
build from the artboards and excludes the overview sheets and historical
mockups from the nine single-screen targets.

| Surface | Live comparison and retained differences |
| --- | --- |
| Desktop Home | Real showroom and single equipped car, with the brand only at top left. The left briefing is readable without moving the car or Start. The original concept's center wordmark is intentionally removed at the owner's request. |
| Desktop Tracks | The selected artwork keeps its warm edge and anchored footer. Download, update, and confirmation are distinct actions; offline setup can be retried and a browser without caching can still select a track online. |
| Desktop Garage | A wider stage frames the actual Roadster and Crimson GT. Inventory, lock state, and equipment remain driven by the game rather than the concept's sample values. |
| Desktop Race | Rank, map, and live clock stay off the driving line. The revised wide speed dial still uses the simulation's actual speed and tick values, with no illustrative scenery adopted as gameplay. |
| Desktop Results | The victory image accents the live finishing rank and legally available Next Race. Ordinary results keep their own retry and receipt; no victory art or fictitious payout is added. |
| Desktop Modes | The three primary tilted cards use the artwork and copper selection. Focus and selection remain distinct, and the other playable modes remain available. |
| Portrait Home | The rail follows the actual car, briefing, and Start. Quick swaps display one car. Functional shortcuts and status chips remain even where the concept omits them. |
| Portrait Race | The native speed arc, route map, controls, and live flight information remain readable. The default joystick differs from the reference's manual controls; validate both input profiles rather than declaring a match from one image. |
| Landscape Race | In manual-button mode the left round radar and right dial leave the road clear. Very short surfaces retain their working fallback rather than forcing the illustrated spacing. |

Candidate `0abef53` passed [branch CI](https://github.com/weskao/skyline-rush/actions/runs/47404579127),
including 17 browser tests against the Firebase Auth and Firestore
emulators plus five rules tests. Those tests did not use live accounts.
The cumulative candidate's Chromium evidence covered 12 live states at
1440 × 900, 390 × 844, and 844 × 390. Subsequent commit `0a2a2a3` verified
and captured the actual angled Pause plate at 1440 × 900, 390 × 844, and
743 × 340, including reduced motion, forced colors on desktop, working
Resume, and advancing to ordinary results and retry.

These are branch implementation and browser checks, not pixel-similarity,
physical-device, full-regression, or release approval claims.

The cockpit toolbar reuses the steel controls and vectors from the
artboard. Pause switches to a clear Resume icon and localized tooltip
while stopped, returning to Pause once driving. Its footprint and
shortcut stay unchanged. Browser regressions checked desktop Escape,
forced colors, and the 743 × 340 touch layout.

The follow-up speedometer review uses the desktop, portrait and landscape
HUD concept crops directly. The live bezel is now double-edged with
cyan-to-warm contrast, stronger graduation, and an italic speed centered
over its unit. The steering controls, underlying readout, 24 live
segments, single driven needle, and EMP effect are unchanged. The
illustrated gear and tachometer numbers are not live gameplay values, so
they were not added. Chromium passed all three layouts and five EMP
checks, including forced colors, a narrower landscape and safe-area
overrides. Captured speeds differ because these are live race views.

### 2026-12-08 — Frosted Home controls

The owner's Home reference uses a dark translucent face, a light steel edge,
and inset depth. The Track, Mode and Daily tiles keep their existing artwork;
the Garage, Progress, and Practice shortcuts use the same tint. Apply a
static, local blur rather than blurring the enclosing layout or the rest of
the interface. Start keeps its solid amber accent. The Garage **NEW** tag stays
in its original top-right corner, above the face. Browsers without backdrop
filter and environments requesting reduced transparency keep a stronger
high-contrast face; forced colors keep the native focus and control states.

The Start bevel, amber face and left-hand checkerboard inlay now use the
same paint in every layout. Breakpoints continue to size its label, touch
target and surrounding space without swapping the background. Fine pointers
get a clearly lit inset rim on the same Home control family; touch keeps
pressed-state feedback and keyboard focus remains distinct. The actual
track art, mode, daily state and Garage **NEW** treatment are unchanged.

The Garage, Progress and Practice shortcuts stack their 3× illustrated
icons above the labels like the portrait reference. The native 72px asset
draws at 24 CSS px in roomy layouts and 18–20 CSS px in compact layouts;
touch targets, labels, the car photo and the Garage NEW badge retain their
existing behavior.

### Cross-device follow-up

The approved responsive rule keeps the speed readout on the left and the map
near the upper-right tools; safe areas, hinges and saved touch controls still
take priority over the composition. Short-landscape Settings keeps the active
translated category readable without moving Close or Done.

On a true ranked Classic win the existing transparent raised-fist driver
replaces the decorative desktop podium trophy, not the placement badge. Narrow
viewports use the same art beside the victory headline to preserve the receipt,
timing grid and action dock. Ordinary finishes and pause never request the art.
The ordinary desktop finish gives placement and elapsed time more weight than
the best record and reward receipt. No outcome, payout or button action changes.
