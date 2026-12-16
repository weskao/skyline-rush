# Skyline Rush cinematic storyboards

These 22 keyframes and two contact sheets define direction for live Three.js cameras,
not production backgrounds or playable footage. GPT ImageGen used existing Roadster 2,
Coast Classic, Tokyo Afterdark, and Garage/Home captures for visual grounding. Reference
art can diverge from the shipped mesh, track or light rig: the actual game assets,
controls, physics and accessibility settings are authoritative.

The individual PNGs are true 16:9 documentation masters prepared from wide outputs
without upscaling to 1920×1080. The contact sheets are assembled from the exact masters,
rather than separately generated artwork. No storyboard PNG belongs in the Vite runtime.

Timing below is art direction: opening times are relative to its first visible frame;
short transitions are relative to that transition and are not additions to race time.
Fields of view are **vertical degrees**. "Live" means the current responsive camera.
The implementation column identifies the planned owning integration, not a claim that
the sequence is already wired or visually accepted.

## Maintenance boundary

Shot data, playable road locations, actor lighting and effect cues are independent of the Home
or Garage layout. The Garage adapter sends its current page, section and displayed car; the
world adapter supplies the viewport pane. Reordering controls, changing labels or moving the
canvas does not require editing shot definitions. The opening screen marks the live scene so
navigation remains hidden even when it shares a layout wrapper with the canvas. The opening
screen owns its overlay and focus; countdown and race results still come from the game.

Interactive menu moves follow the same boundary. The Garage adapter also sends the previewed effect
category (`effect`), and `world.js` hands over the car the Studio draws (`getStageActor`). The
move table in `src/cinematic-navigation.ts` and the pose math in `src/cinematic-menu-pose.ts`
read only that semantic state, the presented camera and the car's bounds. Offsets are in half car
lengths and angles are relative to the car, so a new car or Garage item needs no shot edit.
`tests/cinematic-ui-independence.test.js` fails when a film module reads `document`, `window`,
a selector, class names, `dataset`, DOM geometry, media queries or locales. Only the overlay owners
`cinematic-opening.ts` and `cinematic-cut-light.ts` are listed as exceptions.

## Light, lens and handoff

The editorial dips use one live frame: brief dark-blue grading bridges actual
venue changes and the Tokyo station reposition, without crossing two rendered
scenes, hiding Skip, or pausing the 18-second authored clock. Other short cuts,
such as the wheel-to-body reveal, keep their practical light and action cadence.
The race grid uses one gentler dip, at the aerial to low grid join only; the low pass
then runs on into the close detail and the driver's rig as one continuous move, and
the last camera still hands off to the live driving rig before 3–2–1.
If a slow frame skips the entire dip, the first submitted incoming frame gets
a weaker grade which eases back over 140 ms of presentation time. This does not
add a draw or fix the underlying render stall.

The opening can be skipped with a single tap or click anywhere, Esc, or Space.
The hint matches the current input type and locale; skipping restores Home
focus without carrying that input into a race.

In every layout the finish angle eases directly out of the driving camera, with no
veil or light over the join: wide frames sweep low past the rear wheel to a side-on
flank, while narrow and folded views use their own end-on poses and ease the live
fold projection into the pane-centred one, so the car never passes the hinge or
edge. The lens then eases back into a matching rear-quarter pose; a win ends on a
slightly higher and wider settle, other places stay level and closer. With
natural playback that same last pose and grade stay visible behind Results.
Skip/Comfort and manual cameras retain their original control paths. This edit
uses the real runout and camera, not a replay of a different finish or a static
backdrop. The recorded route finish (including a final-lap crossing) is what
enables this film. The cue is live-only and leaves both the race replay and
saved result unchanged. A stunt or checkpoint timer, a knockout, or the
Endless collision limit takes the usual Results path without a finish-line
camera.

## Live implementation review

The branch renders every opening beat with live scenes. All 22 shots were
compared with the storyboard at `b317343` using the actual gallery and live WebGL cameras.
Uninterrupted playback separately verified the opening sequence and focus in
Chromium Low and Medium; held frames show composition, not timing or FPS.

- **01–04:** The existing car and Garage rig supply the cyan ignition,
  right-facing wheel and silhouette, and ring orbit. The camera pulls back
  from the wheel into the full car, then rises into the same orbit without
  changing the framing at either beat marker. The real floor and lamp
  retain their authored materials rather than the concept's gloss.
  During the orbit, the crimson and cobalt finish beats also show the
  Garage's Champagne Fork and Crescent Arc rims on the four live wheel
  pivots. Warming is optional; a slow or missing asset leaves the actual
  fitted rim visible. The road cut, Skip and Home never change the player's
  equipment or save. The locked build retains the stock finish policy.
- **05–08:** Launch, Tokyo corridor, tire mist, and nitro use the actual track
  and selectable effect library, not the denser neon or haze of the concept.
  The establishing shot uses the real Tokyo Tower approach. The cut to the
  station introduces one continuous drift and nitro pass, with a cooler tint
  on the same road lights only during the opening. The drift camera follows
  the rear quarter so the rear tires and the lane ahead stay visible, even in
  a narrow or folded pane. As boost starts on the same line, the camera
  carries that rear-quarter view forward into the chase instead of jumping
  from the drift to a separate angle. The existing tire mist is subtle; no background or
  effect is composited into the game from the storyboard.
- **09–12:** Coast flight, shore reveal, and title keep the real coastline.
  The low takeoff view tracks the car from behind, keeping the short
  portrait camera on the road side of the guardrail until the car clears it.
  On wide views only, the camera moves a little closer at the middle of the
  takeoff to feature the rear quarter, then returns to the original shared
  pose before the crane. Phone portrait and compact fold framing is unchanged.
  The flight rises into the wide shoreline view, then visibly descends and
  slows into the title without changing road station. An uncut camera path
  carries the near flight into the crane and returns to the title angle. The
  road cinematics own their lens: Home’s panel-fit crop does not carry into
  the flight or title. At
  the final location edit the lens starts in the real Home view and the car
  enters quickly from the edge, instead of showing a sky-only angle before the
  showcase. The settled car and live Home use exactly the same camera.
  Alternate real showroom scenes drive nitro and wheel marks from that
  same timed cue using their own stage car, without changing the normal
  showroom or the equipped effects. Medium Tokyo can briefly retain its
  detached road and decal surfaces for an immediate replay; it releases
  unused surfaces on expiry, and the cold cut remains a separate concern.
- **13–15:** The live Garage retains its controls and swaps in the Vantaire GT
  without a second car. The real track gallery keeps the Coast preview and its
  accessible selection controls rather than becoming a static wide image.
- **16–19:** The grid overview settles into an outside-lane pass, a close rear
  wheel and exhaust detail and the driver's own rig. The starting-grid truck stays
  on the outside front quarter; in narrow panes it dollies forward rather than
  crossing the rail. The loader, a restart, Race again and a track switch all open
  on the film's first frame: no frame of the driving camera or HUD comes first.
  Six browser layouts show the actual field and the handoff to the normal HUD and countdown.
  A separate countdown capture shows the real 3 after the film, with the
  HUD visible. The Coast rail is brighter than the concept; a trial extending
  finish bloom protection to the grid was not effective enough to keep.
- **20–22:** The actual line and rear-flank runoff remain visible. In the
  finish fixture, 8th out of 8 at 1:19.68 was unchanged at Results; Choose
  track returned control to the existing car and track in Home.

Browser-emulated portrait, landscape, and book/tabletop fold checks are
separate from physical-device performance, which remains unverified.

Garage Inspect and explicit effect-focus changes use short moves of the existing camera;
car selection and all catalog tab changes cut directly, without a camera move. These transitions
respect the same motion preferences as other menu changes. Folded opening
and finish actions follow the active scene pane, not the opposite pane. The pre-race film does not
play a countdown tick on the warm-up render; each digit and tick begin
after the film completes or is skipped.

## Opening: 18 seconds

![Opening keyframes 01–12](./opening-storyboard.png)

Four acts, thirteen live shots. The PNG keyframes are the original direction; where the live film
differs, the entry says so.

- **0–5.6 s: Ignition, studio** (01–04)
- **5.6–11.6 s: Speed, road** (05–08, BOOST)
- **11.6–15.2 s: Flight** (09–10)
- **15.2–18 s: Title and arrival** (11–12)

Camera impulses (`src/cinematic-impact.ts`) are shot data: a deterministic shake, kick and FOV punch
of film time, applied inside the director's override and zero under Reduced Motion, Comfort and VFX Off.
Feature triggers (`src/cinematic-locations.ts`) are placed on the same film milliseconds as the impulses.


### 01 Awakening

![01 Awakening](./01-awakening.png)

- **Purpose:** Ignition; introduce the car in fragments.
- **Eye and aim:** At front left, low eye oblique to lamp; aim down the blade.
- **Trajectory and lens:** Short macro dolly in. Vertical FOV: 30–28.
- **Timing:** 0.00 s cue, 1.20 s duration. Slow ease-out.
- **Lighting and grade:** Cool lamp practical over deep navy. Restrained lamp bloom; soften background.
- **Live grade:** Medium and High isolate the cyan lamp with a higher bloom threshold during this shot only. Low keeps its existing no-bloom path; the next cut restores the regular studio grade.
- **Audio:** Low ignition + bass pulse.
- **Entry and exit:** Dark practical on → the same move leaves the lamp for the wheel.
- **Integration owner:** opening director and existing World camera.


### 02 Wheel Detail

![02 Wheel Detail](./02-wheel-detail.png)

- **Purpose:** Establish weight and craftsmanship.
- **Eye and aim:** Low at the left front wheel; aimed at hub and brake.
- **Trajectory and lens:** One continuous track from the lamp along the painted fender to the rim. Vertical FOV: 28–30.
- **Timing:** 1.20 s cue, 1.20 s duration. Ease-in-out.
- **Lighting and grade:** Neutral moving strip and cyan edge.
- **Audio:** Short motor rise.
- **Entry and exit:** Continuous from the lamp → continuous pull back.
- **Integration owner:** opening director and existing World camera.


### 03 Vehicle Reveal

![03 Vehicle Reveal](./03-vehicle-reveal.png)

- **Purpose:** Reveal the complete silhouette.
- **Eye and aim:** Low front three-quarter; target between hood and windshield.
- **Trajectory and lens:** Pull back from the wheel, overshoot wide and settle. Vertical FOV: 30–39.
- **Timing:** 2.40 s cue, 1.20 s duration. Ease-out.
- **Lighting and grade:** White overhead key; warm bounce. Subtle bloom; strong silhouette.
- **Live direction:** The opening wheel detail, car reveal, and orbit keep the car facing screen-right, like the storyboard, without changing timing or the player’s vehicle.
- **Audio:** First music lift.
- **Entry and exit:** Continuous from the wheel → motion-matched orbit.
- **Integration owner:** opening director and existing World camera.


### 04 Orbital Camera

![04 Orbital Camera](./04-orbital-camera.png)

- **Purpose:** Show the paint, then the lit tail and propulsion outlets.
- **Eye and aim:** From the front three-quarter, over the flank, to low on the rear quarter; target body center.
- **Trajectory and lens:** One orbit through a raised side position, settling behind the rear axle at lamp height. Vertical FOV: 39–46.
- **Timing:** 3.60 s cue, 2.00 s duration. Ease-in-out.
- **Lighting and grade:** Cyan studio ring; red tail practical. Light atmospheric separation.
- **Live paint:** As the body turns through the key light it changes through two existing paints and back to the player's own (`src/cinematic-paint.ts`). Each change is a short blend of colour and finish on the real body; nothing is equipped and the finish is restored in the same draw.
- **Audio:** Mechanical swell.
- **Entry and exit:** Continue the reveal → match cut on the rear quarter, under the light dip.
- **Integration owner:** opening director and existing World camera.


### 05 Launch

![05 Launch](./05-launch.png)

The reference matches the live Tokyo Tower approach; the low rear-quarter pose and pearl-white Roadster 2 reference are retained from the previous master. The running game still uses the selected car.

- **Purpose:** Move from studio to velocity.
- **Eye and aim:** The studio's rear-quarter framing, now on the Tokyo road; aim beyond the car.
- **Trajectory and lens:** The car pulls away while the camera rises into the establishing wide. Vertical FOV: 46–55.
- **Timing:** 5.60 s cue, 1.10 s duration. Ease-in.
- **Lighting and grade:** Tokyo night; Tower ahead. Roadside parallax only.
- **Audio:** Lift-off throttle + gear cue.
- **Entry and exit:** Rear-quarter match cut → continuous into the wide.
- **Integration owner:** opening director and existing World camera.


### 06 Tokyo Night

![06 Tokyo Night](./06-tokyo-night.png)

- **Purpose:** Establish Tokyo and the Tower approach.
- **Eye and aim:** High rear shoulder, aimed between the Tower (left of the road) and the line train crossing on the viaduct ahead-right, about 35° apart.
- **Trajectory and lens:** Continue the rise and pull back. Vertical FOV: 55–57; narrow frames and folded panes widen it to keep at least 44° across, so both landmarks stay in view.
- **Live framing:** A rear shoulder camera leads into the real station corridor instead of facing across the road; compact and folded screens keep the car inside the active view.
- **Timing:** 6.70 s cue, 1.20 s duration. Quick ease-out.
- **Lighting and grade:** Cyan rails, localized magenta. Minor streaks in peripheral pixels.
- **Audio:** Gear rise + street ambience.
- **World beat (open):** The Tokyo trains run on the film's own scene clock (`openingSceneTime`, `src/cinematic-world-beats.ts`): one film millisecond is one scene millisecond, the track's own seed, no jump between shots. No authored camera here sees a Tokyo rail line (the only line streamed is left of the curving road, off screen in every layout), so a train passing in frame still needs an owner decision on the wide's aim or the beat's place.
- **Entry and exit:** Continuous from the launch → drift beat, under the light dip.
- **Integration owner:** opening director and existing World camera.


### 07 Drift

![07 Drift](./07-drift.png)

- **Purpose:** Show deliberate weight transfer.
- **Eye and aim:** Low rear three-quarter at axle height, on the outside of the slide.
- **Trajectory and lens:** Track with the car as it rotates, rising slightly to the corner exit. Vertical FOV: 50–51.
- **Live framing:** A pure side-on view cannot hold the whole car inside a portrait, tablet or folded pane, so the live shot sits on the rear three-quarter.
- **Timing:** 7.90 s cue, 1.25 s duration. Ease-in-out.
- **Lighting and grade:** Reflect rail colors on the road. Shared tyre marks and mist, with the Garage Embercut ribbon and embers in trial builds; hold car sharp.
- **Audio:** Tire scrub + brief lift.
- **Entry and exit:** Beat cut → the corner exit is the NITRO shot's first frame.
- **Integration owner:** opening director and existing World camera.


### 08 Nitro

![08 Nitro](./08-nitro.png)

- **Purpose:** Make NITRO readable as its own beat.
- **Eye and aim:** From the drift's corner exit to a centred low chase; aim just ahead of the car.
- **Trajectory and lens:** Swing in behind the car as it ignites. Vertical FOV: 51–58.
- **Impact:** Ignition 0.12 s into the shot: kick back, shake and a 5-degree FOV punch, on the frame the flames light.
- **Timing:** 9.15 s cue, 1.20 s duration. Ease-in-out.
- **Lighting and grade:** Warm exhaust flames; neutral road edges. Light trails away from vehicle.
- **Audio:** Nitro ramp + wind tail.
- **World beat:** A real rival (its own model and paint, rival 0 of the rehearsal race) runs 13.4 m ahead in the outer-left lane at 50 m/s from the drift's first frame (`overtakenRival`); the player passes it about 0.35 s into the NITRO shot, at least 2.7 m apart laterally and clear of every solid prop and the deck train. Home gets its showcase rival back.
- **Entry and exit:** Continuous from the drift → continuous into BOOST.
- **Integration owner:** opening director and existing World camera.


### 08b Boost

No storyboard keyframe: this beat was added to the live film.

- **Purpose:** Show BOOST as a different effect from NITRO.
- **Eye and aim:** From the chase down to the low rear quarter, where the boost jets burn.
- **Trajectory and lens:** Drop and tighten on the hit. Vertical FOV: 58–46.
- **Impact:** Boost hit 0.40 s into the shot: second impulse, a 6-degree FOV punch, on the frame the blue-white jets fire.
- **Pickup:** A road tank lies in the car's lane through the NITRO chase. The car takes it 0.20 s into the shot, just before the BOOST hit, with the race's own model, absorb and collect burst. It is staged on the film's own road (`pickup` in the shot table): no reward, no race item.
- **Timing:** 10.35 s cue, 1.25 s duration. Ease-in-out.
- **Lighting and grade:** Blue-white jets against the warm NITRO trail of the previous beat.
- **Audio:** Launch accent.
- **Entry and exit:** Continuous from the chase → take-off, under the light dip.
- **Integration owner:** opening director and existing World camera.


### 09 Rocket Flight

![09 Rocket Flight](./09-rocket-flight.png)

- **Purpose:** Show separation from the road.
- **Eye and aim:** Aft quarter below wing height, aim at rear axle.
- **Trajectory and lens:** Low rising chase off guardrail height. Vertical FOV: 51–54.
- **Impact:** Take-off 0.06 s into the shot: kick and a 4.5-degree FOV punch as the car leaves the road.
- **Timing:** 11.60 s cue, 1.50 s duration. Ease-in-out.
- **Lighting and grade:** Warm shore practicals; lavender outlets. Short distinct exhaust plumes.
- **Live grade:** The outdoor flight, coast overview, and title beats raise the bloom threshold and limit spill on the car and rails; the everyday race and the Home arrival keep their own lighting.
- **Audio:** Rocket onset over bass.
- **Entry and exit:** Continue through the last close-flight camera into the aerial; no venue cut.
- **Integration owner:** opening director and existing World camera.


### 10 Skyline Reveal

![10 Skyline Reveal](./10-skyline-reveal.png)

- **Purpose:** Reveal geographic scale, then land.
- **Eye and aim:** Aerial crane above shoreline; aim over road to horizon.
- **Trajectory and lens:** Rise to the long shoreline view, then descend with the car. Vertical FOV: 54–57–47.
- **Impact:** Touchdown 1.75 s into the shot: a short, sharp landing shake.
- **Landing dust:** On the same frame the race's own landing-dust burst rises where the wheels meet the road, once. The film stages the touchdown on its own road; a real race still raises dust only while racing.
- **Timing:** 13.10 s cue, 2.10 s duration. Ease-in-out.
- **Lighting and grade:** Sun behind coastal thin cloud. Mild haze for depth.
- **Audio:** Wind and musical held note.
- **Entry and exit:** Rise to a wide shoreline view, then settle with the landing toward the title.
- **Integration owner:** opening director and existing World camera.


### 11 Logo Reveal

![11 Logo Reveal](./11-logo-reveal.png)

- **Purpose:** Identify the game without obscuring the hero.
- **Eye and aim:** Rear three-quarter overlook with the road ahead, matching the flight's screen direction.
- **Trajectory and lens:** Slow stable push; hold title-safe area. Vertical FOV: 47–46.
- **Timing:** 15.20 s cue, 1.20 s duration. Ease-out.
- **Lighting and grade:** Warm sunrise and cool facing fill. Single title accent; no screen flash.
- **Live title:** Reuse the Home emblem and wide brand lettering, with readable text if the artwork cannot load. On compact and folded screens the same camera pulls back so the car does not cross the edge of the active frame.
- **Audio:** Logo resolve + music downbeat.
- **Entry and exit:** Continuous from the landing → Home arrival, under the light dip.
- **Integration owner:** opening director and existing World camera.


### 12 Main Menu

![12 Main Menu](./12-main-menu.png)

- **Purpose:** Return motion and attention to interaction.
- **Eye and aim:** The actual Home camera, lens and viewport for the whole shot.
- **Trajectory and lens:** The camera does not move. The car enters fast from outside the frame with its nitro trail, brakes, leaves tyre marks and settles on the untouched Home display pose.
- **Timing:** 16.40 s cue, 1.60 s duration. Linear clock; the arrival carries its own braking curve.
- **Lighting and grade:** Home's own lighting. Clear any cinematic masking.
- **Join:** The last film frame and the first Home frame share camera, lens, view, viewport and car pose. `tests/cinematic-opening-handoff-browser.spec.js` measures it on desktop, phone portrait and landscape, tablet and both folds.
- **Home reveal:** After the car settles, Home's controls and desktop masthead ease in around it in three short staggered groups (the existing Home arrival). Skip, Reduced Motion, Comfort and VFX Off show Home at once.
- **Audio:** Audio bridge to existing Home music.
- **Entry and exit:** Light dip into the live Home frame → live controls; focus restored to START.
- **Integration owner:** opening director and existing World camera.


## Game-wide transitions

Direction references: [Gran Turismo 7's trackside and music replays](https://www.gran-turismo.com/gb/news/00_1796083.html)
and [Forza Horizon 5's in-game Initial Drive](https://forza.net/news/gamescom-2021-forza-horizon-5-debuts-cover-cars).
For Skyline Rush the editorial choice is to keep one car and its line of
travel identifiable during lens changes, and hand off to the actual live view
rather than copy either game's footage or presentation timing.

![Transition keyframes 13–22](./transition-storyboard.png)


### 13 Menu To Garage

![13 Menu To Garage](./13-menu-to-garage.png)

- **Purpose:** Connect Home to the inspection space.
- **Eye and aim:** Begin at the live Home car; end rear-quarter Studio rig.
- **Trajectory and lens:** Short wrap; geometry occlusion masks cut. Vertical FOV: 43→49.
- **Timing:** 0.00 s cue, 0.50 s duration. Ease-in-out.
- **Lighting and grade:** Shore warmth into studio strips. No full-screen blackout.
- **Audio:** Soft transition whoosh.
- **Entry and exit:** Match body edge; Garage controls available immediately.
- **Integration owner:** Garage stage and shared camera director.
- **Implemented:** The entry cuts directly to the live Garage pose on its first frame. Inside Garage, `inspect` (0.50 s), `garage-catalog` (0.45 s) and `effects` (0.50 s) use directed camera moves. Effects frames the rear for exhaust, nitro and launch effects, and the low side (pitch 0.10) for drift trails and airflow. Scrolling a catalog does not move the camera.


### 14 Vehicle Selection

![14 Vehicle Selection](./14-vehicle-selection.png)

- **Purpose:** Make selection informative, not disorienting.
- **Eye and aim:** Show turntable center, keep same optical framing.
- **Trajectory and lens:** Keep the current Garage camera and lens; choosing a vehicle does not start an orbit or dolly.
- **Timing:** Update the selection immediately; keep the current live scene visible while an uncached vehicle loads.
- **Lighting and grade:** Existing cyan studio ring. No two vehicles onscreen.
- **Audio:** Existing selection feedback.
- **Entry and exit:** Keep the same canvas and scene through the swap, then hold the new vehicle in the same view.
- **Integration owner:** Garage selection and shared model loader.
- **Implemented:** The navigation director does not request a move for a vehicle pick. The model loader keeps rendering the current stage while the selected asset loads, then swaps the displayed car once ready. The road or Studio does not disappear or show both cars.


### 15 Track Selection

![15 Track Selection](./15-track-selection.png)

- **Purpose:** Orient the player to the selected landmark.
- **Eye and aim:** High oblique over a representative route sector.
- **Trajectory and lens:** Short overview push while selection settles. Vertical FOV: 56.
- **Timing:** 0.00 s cue, 0.40 s duration. Ease-out.
- **Lighting and grade:** Use actual track palette. No shimmer sweep; do not move the rail twice.
- **Audio:** Existing track-selection feedback.
- **Entry and exit:** Stable wide frame → preparation only after confirm.
- **Integration owner:** Track gallery and World showcase camera.
- **Implemented:** `track` move (0.40 s, ease-out). It rises and pushes over the route by 0.42/0.50 half car lengths from the presented pose, with almost no orbit. The surface itself enters and leaves with the shared menu family: lateral on wide panes, and a short 8 px vertical move on compact panes (`(max-width: 900px), (max-height: 500px)`) and hinged panes.


### 16 Race Preparation

![16 Race Preparation](./16-race-preparation.png)

- **Purpose:** Locate the track and starting sector.
- **Eye and aim:** Aerial starting-sector anchor; look toward grid.
- **Trajectory and lens:** Descend on constrained path. Vertical FOV: 57.
- **Live framing:** Long shot. 14 m up and 14 m behind on the outside of the player's
  lane, craning down to 6.3 m; 57°→54°. It is also the frame that warms the grid, so
  the loading screen and every restart open on it. On a fold it is composed inside
  the scene pane, from further back, so the player's car never sits under the hinge.
- **Departure (START on Home only):** the first 0.90 s (`departFromHomeMs`) open on the
  camera Home presented, held relative to the car, which now stands on the grid: a match
  cut on the car. The camera then cranes about the car (yaw the short way, pitch and
  distance) into the aerial, while Home's lens (FOV, off-axis shift, fold crop) eases into
  the film's. From 0.90 s on, every frame is the authored shot. Same timeline, no added
  delay. A restart, Race again or a skipped prelude opens on the aerial as before
  (`src/cinematic-departure.ts`, `tests/cinematic-departure.test.js`,
  `tests/race-departure-browser.spec.js`).
- **Timing:** 0.00 s cue, 1.05 s duration. Ease-in-out.
- **Lighting and grade:** Selected track lighting. Reuse warmed environment; no blank frame.
- **Audio:** Ambience bridge.
- **Entry and exit:** Overview → grid on track-side occlusion.
- **Integration owner:** race presentation and World camera.


### 17 Starting Grid

![17 Starting Grid](./17-starting-grid.png)

- **Purpose:** Set up player and rivals.
- **Eye and aim:** Trackside just above wheel height; look across grid.
- **Trajectory and lens:** Low, brief lateral truck. Vertical FOV: 42.
- **Live framing:** Medium shot, 45°→47°, to keep the whole car in the move. The active
  scene pane owns the framing on folds; the move picks the outside of the
  player’s starting lane so the next car is not in the foreground. [Crucible midpoint recipe](../../designs/crucible/pre-race-starting-grid.json).
- **Timing:** 1.05 s cue, 0.80 s duration. Ease-out. The only grid light dip is on this entry.
- **Impact:** A light trackside thump 0.04 s into the shot, as the dip opens (0.26 s).
- **Lighting and grade:** Track key and car reflections. Rivals visible only when mode has them.
- **Audio:** Engine idle layer.
- **Entry and exit:** Lateral match → behind-player framing.
- **Integration owner:** race presentation and World camera.


### 18 Race Countdown

![18 Race Countdown](./18-race-countdown.png)

- **Purpose:** Make the countdown authoritative and readable.
- **Eye and aim:** Approach chase framing away from UI safe areas.
- **Trajectory and lens:** Single short push; normal phase countdown in control. Vertical FOV: 49→57.
- **Live framing:** Close shot. The pass carries on around the outside rear quarter
  and drops to 0.5 m beside the rear wheel and exhaust, 47°→36°, where the paint and
  the equipped rear effects read. Same move as 17: no cut and no light dip. The lens
  aims at the outside rear corner, so a narrow frame or a fold pane still holds the
  whole tyre and the near end of the tail; a wide frame holds the whole tail.
- **Timing:** 1.85 s cue, 0.65 s duration. Ease-in-out.
- **Lighting and grade:** Preserve grid lighting. Do not add a second countdown.
- **Audio:** Race countdown cue unchanged.
- **Entry and exit:** Pose continuity → live gameplay.
- **Integration owner:** race presentation and existing race-camera.


### 19 Gameplay Handoff

![19 Gameplay Handoff](./19-gameplay-handoff.png)

- **Purpose:** Settle into the actual driver-selected rig.
- **Eye and aim:** Aim from interpolated view to live chase or first person.
- **Trajectory and lens:** Damped blend with a bounded offset. Vertical FOV: Live.
- **Live framing:** Rises from the detail into the chase or first-person rig the
  driver selected; pose, lens and fold projection all reach the live values on the last frame.
- **Timing:** 2.50 s cue, 0.50 s duration. Ease-out. The film is 3.00 s in total.
- **Impact:** Engine-blip hit on entry, gone after 0.30 s, so the last frames are the untouched live rig.
- **Lighting and grade:** Live game lighting. No cinematic mask in active driving.
- **Audio:** Existing start cue only.
- **Entry and exit:** Release camera ownership before first game step.
- **Integration owner:** race presentation and existing race-camera.


### 20 Finish Line

![20 Finish Line](./20-finish-line.png)

- **Purpose:** Make the confirmed crossing feel significant.
- **Eye and aim:** Low trackside facing the line; track through crossing.
- **Trajectory and lens:** Short follow from a safe lateral point. Vertical FOV: 46.
- **Timing:** 0.00 s cue, 1.35 s duration. Ease-out.
- **Impact:** Two hits: crossing the line (0.00 s, starts from zero on the live frame) and the
  whoosh as the lens passes low behind the tail (0.675 s). Each lasts 0.42 s.
- **Lighting and grade:** Respect time of day; restrained highlight. Optional purely presentational slowdown.
- **Live framing:** Eases out of the driving camera over 0.46 s, sweeps down to
  0.55 m beside the rear wheel (medium-close) and out to a side-on flank at 45°.
  The camera stays on the road-centre side of the car, away from the nearer rail.
- **Live compact framing:** On tall phones and split screens, both finish beats
  use a car-centred, more end-on version of the camera that cranes up the rear quarter. [Crucible portrait runoff recipe](../../designs/crucible/finish-compact-roadster2.json).
- **Live grade:** The finish film suppresses bloom around painted stripes
  and strong reflections without changing track exposure or gameplay lighting.
- **Audio:** One existing finish cue.
- **Entry and exit:** Cut only after result exists.
- **Integration owner:** race presentation, results and existing race audio.


### 21 Post Race

![21 Post Race](./21-post-race.png)

- **Purpose:** Preserve actual rank while results become readable.
- **Eye and aim:** Rear flank at a comfortable distance; leave type safe areas.
- **Trajectory and lens:** Paced tracking drift; stabilize under live results. Vertical FOV: 48.
- **Live framing:** Flank → rear-quarter hero. Level and closer for 2nd place and
  below (2.0 m up, 47°); first place rises to 3.1 m and settles wider at 50°. The
  place is read from the finished result and never written.
- **Timing:** 1.35 s cue, 2.15 s duration. Ease-in-out.
- **Impact:** First place only: one hit 1.60 s into the shot, over 0.10 s before the hold, so the
  pose kept behind Results is the authored one.
- **Lighting and grade:** Neutral race lighting; warmer live victory accent only when first. Winners and non-winners remain distinct.
- **Audio:** Bridge to existing result audio.
- **Entry and exit:** Reveal results; preserve actions and focus.
- **Integration owner:** race presentation, results and existing race audio.


### 22 Return To Menu

![22 Return To Menu](./22-return-to-menu.png)

- **Purpose:** Return to a familiar, interactive Home view.
- **Eye and aim:** End on live Home rig, honor selected car/track.
- **Trajectory and lens:** Blend via matched body/road direction. Vertical FOV: Live.
- **Timing:** 0.00 s cue, 0.45 s duration. Ease-out.
- **Lighting and grade:** Existing Home environment. No startup reload or blank frame.
- **Audio:** Resume existing Home music.
- **Entry and exit:** Return, Replay and Garage remain independent actions.
- **Integration owner:** Home arrival controller and World showcase camera.
- **Implemented:** `home` move (0.45 s, ease-out). It starts from whatever camera was presented on the previous frame, including the finish camera held behind Results. It blends yaw on the shortest arc about the car, so body and road direction match on arrival, and settles on the live Home rig. Reduced Motion, Comfort and VFX Off change immediately.

## Acquisition paint premiere

A newly acquired paint plays in the shared reveal (`presentAcquisition`) on the player's equipped
car, before the hero framing of the car premiere. The shot table is `paintShots` in
`src/acquisition-car-camera.ts`. Each pose is yaw, pitch, bounds fill, longitudinal focus and
vertical FOV relative to the car, plus the key light's azimuth about the car (radians from the
nose; π is straight behind it). One continuous smoothstep camera, no cuts. The existing short light
dip marks each beat. No keyframe PNG: the table was tuned on real WebGL captures of the reveal,
because Crucible was not available. `revealLoadout` (`src/acquisition-stage-loadout.ts`) puts the
paint on the stage's own copy of the model, so nothing equipped is ever written. Skip, finish, a
failed model and a lost context therefore have nothing to restore. Reduced Motion, Comfort,
VFX Off and Low show the paint card unchanged. Guards: `tests/acquisition-paint-premiere.test.js`,
`tests/acquisition-paint-premiere-browser.spec.js`; captures:
`tests/acquisition-paint-premiere-capture-browser.spec.js` (`CAPTURE_PAINT=1`).

### P1 Flake

- **Purpose:** Read the colour and its metallic flake up close.
- **Eye and aim:** Low on the rear-quarter flank, cropped into the body (fill 1.6 → 1.4), looking
  forward along the panel.
- **Trajectory and lens:** Slides forward along the flank. Vertical FOV 24 → 26.
- **Timing:** 0.00–1.70 s.
- **Lighting:** The key starts behind the car (2.7 rad) and sweeps to the side (1.6 rad), so the
  highlight runs along the panel.

### P2 Clearcoat

- **Purpose:** Show the clearcoat reflection across the whole silhouette.
- **Eye and aim:** Near-level profile (pitch .05), the whole car in frame with the nose clear of the pane edge (fill .86).
- **Trajectory and lens:** Continues from P1 to the side. Vertical FOV 30.
- **Timing:** 1.70–3.30 s.
- **Lighting:** The key keeps sweeping towards the nose (1.6 → .7 rad); the reflection travels
  from tail to front.

### P3 Hero

- **Purpose:** Hand over to the reveal copy on the same framing as the car premiere.
- **Eye and aim, lens:** Equal to the car premiere's hero pose on every axis.
- **Timing:** 3.30 s, settling at 4.50 s; still from 5.20 s.
- **Lighting:** The car premiere's studio key (atan2(3, 5)). The copy is hidden in P1 and P2 and
  returns here.

## Runtime and acceptance contracts

- Startup uses only loaded assets, never gates the menu on optional scenes, and allows skip
  on the first visible cinematic frame. A win, race time, starting grid and rewards must
  always come from the race engine, never from storyboard data or presentation time.
- Before handling user input, relinquish cinematic camera ownership. Cancellation, replay,
  reduced motion and a graphics-context interruption release audio and camera overrides.
- Verify real WebGL, 16:9 and narrow/wide device layouts, contiguous frame pacing, late art,
  focus restoration, audio activation and both normal and reduced-motion settings.
  Browser-emulated phones/folds/tablets are not physical hardware evidence.
- Save runtime screenshots and recordings from the test build in `artifacts/cinematics/`.
  Compare shot composition, transition continuity and performance independently of the
  structural asset test.


## Implementation checkpoint: live opening locations

The opening uses the existing Garage studio and a sandboxed preview on the
existing Coast Classic and Tokyo Afterdark roads. No storyboard PNG ships as
a scene. The car's distance, drift, boost and lift poses belong to the preview,
not to a user race. Garage, Tokyo and Coast are asserted in order
on successfully presented WebGL frames. The final shot returns to the Home
track that was already selected; the scene rehearsal does not publish a track
selection or race-ready event. In shot 12, the real Home car approaches from
outside the lens with the existing launch sound, standard NITRO trail and
classic rubber drift. It settles onto the untouched display pose. The film
uses a temporary loadout and restores the equipped cosmetics; reduced
motion and interrupting the opening retain the normal Home behavior.

The 18-second scene table, frame controller, sound accent map and route
samples are owned by `src/cinematic-shots.ts`, `src/world-cinematic-frames.ts`,
`src/cinematic-audio.ts` and `src/cinematic-locations.ts`. Camera and lamp
changes are restored after the draw. On a race start with a countdown, shots 16–19
play as a separate three-second presentation before the normal rig shows
3–2–1. The race clock and countdown sounds stay held during the film.
Touch or mouse click anywhere, Escape or Space releases the film; Settings
→ Display can skip it every time. Reduced Motion, Comfort and effects-off
go straight to the ordinary countdown. Shots 20–21 use a 3.5-second presentation-only finish clock and
an immediate Show results action. Reduced motion, Comfort and effects-off
retain the normal result behavior. The new camera never writes a result or
changes the time/rank. The opening caps a single delayed graphics frame's
contribution to its clock so a slow shader compile does not erase a venue;
normal frame cadence still runs the 18-second sequence. Shot matching and
interactive transitions need final reference matching. The live renderer
adds short, interruptible camera moves on entering Garage, replacing the
displayed vehicle, committing a new track, or returning Home. Mode and
track exits use a contextual lateral movement on wide screens and a short
vertical movement on compact or hinged screens instead of a generic fade.
Focus restoration, downloads, and the car/track selection owners remain
with the existing UI.
