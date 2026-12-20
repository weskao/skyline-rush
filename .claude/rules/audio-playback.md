---
paths:
  - "src/audio.js"
  - "src/audio-tone.ts"
  - "src/music-playback.ts"
  - "src/music-arrangement.ts"
  - "src/audio-noise.ts"
  - "src/audio-engine-mix.ts"
  - "src/race-audio-events.ts"
  - "src/audio-idle-render.ts"
  - "src/race-start-audio.ts"
  - "src/race-start-voices.ts"
  - "src/race-start-instruments.ts"
  - "src/race-start-dsp.ts"
  - "tests/race-start-audio.test.js"
  - "src/tokyo-train-audio.ts"
  - "src/tokyo-train-voice.ts"
  - "tests/tokyo-train-audio.test.js"
  - "tests/tokyo-train-voice.test.js"
  - "tests/race-audio-events.test.js"
  - "tests/tokyo-spatial-audio-browser.spec.js"
  - "src/audio-context-health.ts"
  - "src/audio-page-lifecycle.ts"
  - "src/audio-ui.ts"
  - "src/audio-settings.ts"
  - "src/startup-audio.ts"
  - "src/user-activation.ts"
  - "src/result-audio.ts"
  - "src/feedback-sounds.ts"
  - "src/finish-crowd-audio.ts"
  - "src/victory-crowd-render.ts"
  - "src/crowd-voice-synth.ts"
  - "scripts/audio/render-victory-crowd.mjs"
  - "tests/finish-crowd-audio.test.js"
  - "src/ui-click-audio.ts"
  - "src/mode-audio.ts"
  - "tests/audio*.test.js"
  - "tests/ui-click-audio*"
  - "tests/music-*-browser.spec.js"
  - "tests/helpers/music-probe.js"
---

# Music plays when the setting says it does

Trap (2026-11-14): with music on, players heard nothing until something unrelated happened. Four
separate causes, each now removed in `src/audio.js` / `src/audio-ui.ts`:

- **Music waited for the 3D world.** Notes were only scheduled from `update()`, called by the frame
  loop, so nothing sounded until `createWorld` and the shader warm-up frame finished (781 ms desktop,
  3.9 s at 6x CPU throttle). `prelude()` now queues 8 s of the intro (`PRELUDE`) as soon as music is
  on, before the world exists; `update()` continues from the same `nextStep`. Never move music
  scheduling back behind the frame loop. Guard: `tests/music-autoplay-browser.spec.js`.
- **`open()` trusted a cached `hidden` flag.** A page shown again without `visibilitychange` (bfcache,
  app switch, iOS home-screen apps) kept the flag `true`, so every tap rebuilt or re-suspended the
  context. Read live `document.hidden` (`pageHidden()`), and resync on `pageshow` and `focus`.
  Guards: `tests/audio.test.js` (live hidden), `tests/music-gesture-browser.spec.js` (B repro).
- **One failed `resume()` was final.** Retry at most once a second while sound or music is on, the
  page is visible, and the page has had a gesture (`navigator.userActivation.hasBeenActive`). If
  the browser exposes an interrupted `AudioSession`, automatic retries wait for the OS to release
  it. Read live visibility again before completing a delayed recovery. Per-frame: no allocations,
  no promises awaited on the healthy path.
- **A system interruption can leave a frozen clock with state `running`.** Sample
  `AudioContext.currentTime` during visible frames and check it on gestures. If it stops advancing,
  try a single suspend/resume cycle, then reuse the gesture-only rebuild if the same context stays
  stuck. Keep the current race song, mixer settings and 1 s rebuild guard. Guards:
  `tests/audio.test.js`, `tests/music-gesture-browser.spec.js`.
- **Returning to the page may omit a visibility event.** Startup and the game share handling for
  `visibilitychange`, `pagehide`/`pageshow`, `freeze`/`resume`, and `focus`.
- **Auto-unlock can fail temporarily.** The switches retain the player's preferences so later taps
  still retry; only a player's toggle or slider release writes to storage. Guard: `tests/audio-ui.test.js`.

## Rules

- The live prelude queues the opening score or shared intro before rendering starts. Keep this immediate start
  while the track's offline graph is built in short batches. Once the rendered buffer is ready, `music-playback.ts`
  aligns a native `AudioBufferSourceNode` loop to the playing beat. The audio thread repeats it through map setup,
  shader compilation and long render stalls. Keep the live lookahead bounded and retain it if offline rendering fails.
  Guard: `tests/music-loading-browser.spec.js` reads actual PCM during a blocked main thread with the map cover visible
  and in a live race.
- The opening vehicle mix takes its speed, drift, thrust, boost and contact from the successfully submitted
  rehearsal actor or the same Home arrival cue that drives the rendered car. Reuse the race's engine/air/tyre
  mix and physical cues; only editorial accents key off shot IDs. Trial frames and context-loss frames must
  not publish sound. Completion, Skip and cancel release the film's cues without touching other SFX.
  Guards: `tests/world-frame-draw.test.js`, `tests/cinematic-vehicle-audio-browser.spec.js`.
- Retire the old loop and cancel queued live notes on a song change. The shared Home intro plays across course selections.
  Muting cuts the bus to zero and cancels playback immediately. A page suspension keeps the loop position.
- **A unit-test mock `AudioContext` freezes wall time with its clock.** Its `currentTime` never moves, so
  500 ms of real time (`CLOCK_STALL_MS`, `src/audio-context-health.ts`) reads as a stalled clock and every
  later cue is dropped. Trap (2026-11-28, pre-push): synthesizing the car-hero buffer took 521 ms under the
  full suite and `equip-confirmed` played nothing. `installAudio` (`tests/audio.test.js`) pins
  `performance.now` unless the test already mocks it; a new mock harness does the same. Guard: *the mock
  audio clock never reads as stalled on a slow runner*.
- Music-note tests count only notes that were not cancelled (`stopped !== undefined` in the mock):
  `cutMusic()` stops queued notes without a time.
- **Playwright counts as a user gesture.** `page.evaluate`, locator assertions and `locator.click()`'s
  actionability checks give the page sticky activation, so the resume retry can legitimately start
  audio before the "first tap". Specs about blocked autoplay read the page through a CDP
  `Runtime.evaluate` with `userGesture: false` and tap with `page.mouse` until the tap under test.
- The VITE_DIAG snapshot carries `sound.diagnostics()` (context state, hidden flag, `document.hidden`,
  musicOn, currentTime); keep it inside `if (import.meta.env.VITE_DIAG)`.
- **Tokyo train audio is a persistent physically modelled Japanese EMU** (`src/tokyo-train-voice.ts`, owner
  2026-12-12): viaduct body rumble (lowpass 320 Hz), rail-joint ガタンゴトン from the real bogie layout
  (`railJointAxles`: 2.1 m wheelbase, bogie centres 69 % of the car pitch) over rolling roar. Sustained
  motor and gear oscillators sound like a horn during a pass. Use the rolling layers, with the rail loop
  following speed, car pitch and Doppler. `tokyoTrainAudioState` uses the nearest body point
  of the deck or crossing train, true 3D distance, squared attenuation (full at 8 m; silent at 260 m), distance
  lowpass and relative radial Doppler. Space: two HRTF `PannerNode`s place the body's halves (line source:
  ±perpendicular distance along the body, clamped to it) in the road frame with elevation; stereo pan, then
  mono, are the fallbacks. Audible from the first countdown frame at the drawn scene time; silent off Tokyo,
  in Endless, `ready`, paused and finished. No new nodes per frame; one rail buffer per context. Guards:
  `tests/tokyo-train-voice.test.js`, `tests/tokyo-train-audio.test.js`, `tests/tokyo-spatial-audio-browser.spec.js`.
- Train recovery uses a strength-scaled dedicated impact, physical contact at the ballistic phase's end,
  then the shared recovery return and tyre touchdown. Manual R plays a short actuator-confirmation layer
  only when accepted. All follow race transitions, respect SFX mute and pause, and never replay consumed cues.
  Guards: `tests/race-audio-events.test.js`, `tests/audio.test.js`.
- **The finish crowd cheers only a race win** (owner 2026-12-20, `src/finish-crowd-audio.ts`): 1st place against
  rivals, never a lost, failed, solo or crashed finish. The stadium cheer is synthesized once per page
  (`victory-crowd-render.ts`: shouted voices, claps and whistles at three distances in one stadium reverb) in idle
  slices that start when sound is on, then plays as one SFX voice; the music steps back under it and it steps back
  under the victory fanfare. Never move the render onto the finish frame. Listen with
  `node scripts/audio/render-victory-crowd.mjs <dir>`; unit tests check shape and level, not taste.
  Guard: `tests/finish-crowd-audio.test.js`.
- Preserve: per-course race songs, the shared intro on home selection, suspend on page hidden, iOS
  silent-switch playback (`navigator.audioSession.type = 'playback'`), the 1 s iOS rebuild guard.

## Race-start call (3, 2, 1, GO)

Owner, 2026-12-20: the start follows the pattern of popular racing games, voiced by instruments rather than
UI beeps. `src/race-start-audio.ts` owns it (`race-start-instruments.ts`, `race-start-voices.ts`, `race-start-dsp.ts`).

- One cue a second. The three counts are identical (a struck bell on A5 = 880 Hz over an A power-chord
  brass/strings stab and a timpani hit); GO is the bell an octave up (1760 Hz), louder, over a fuller A major
  stab, timpani and a crash cymbal. Do not give each count its own pitch.
- No car sounds in the call (owner): no rival revs, launch, gear shift or tyres; the player's engine is the
  only car heard. GO ends within 1 s with no sustained tail (no drone, long bell ring or crowd swell).
- Around it: grandstand slap-back, an open-air hall, and a crowd bed that rises on every count and cheers
  once, briefly, at GO. All original synthesis; never paste in recorded game audio.
- Each cue is one pre-rendered stereo buffer voice on `master` (mute, volume, pause, voice cap unchanged);
  the music ducks to 55 % under it. Peaks stay ≤ 0.24 (8 dB under the limiter at max SFX).
- The PCM renders once per page in ~30 short steps (`prewarmRaceStart`, one per quiet `sound.update` outside
  racing, via `src/audio-idle-render.ts`), never in one frame; a cue needed early finishes its own render on
  demand. Keep any new layer a bounded step. Guards: `tests/race-start-audio.test.js`, `tests/audio.test.js`,
  `tests/race-audio-events.test.js`.

## Spatial audio for course objects

Apply to every map's signature scene emitter when it has an audible physical presence (e.g. Tokyo trains,
moving machinery, waterfalls, wind or passing traffic). Use the existing audio engine and SFX bus, not a
separate AudioContext or autonomous soundtrack per prop.

- **Source / listener geometry:** derive emitter position, orientation, speed and extent from the same
  simulation/route frame and animated state as the drawn/collidable object. Use the player's real 3D
  position (including elevation, lateral offset, curves and branches); use the nearest point on a large
  object's body rather than its pivot. Do not use screen offsets, camera zoom, or distance along the
  track alone as acoustic distance. Long or crossing objects should remain audible while their body is nearby.
- **Attenuation:** define a justified near/full-level radius and audible cutoff for each source family.
  Use a smooth, monotonic, perceptually useful distance falloff (e.g. squared gain ramp); a far or inactive
  emitter must be silent. Do not copy Tokyo's 8–260 m tuning onto every object. Soften distant high-frequency
  content and use tunnel/occlusion filtering only when the actual geometry supports it. Avoid abrupt changes
  when the closest emitter switches; prefer a bounded, smoothed mix and stable priority.
- **Motion and direction:** moving emitters use relative radial velocity (source minus listener) for
  Doppler pitch, with physical speed of sound and bounded playback rate. Change wheel cadence, mechanical
  rhythm and intensity using actual motion; stationary emitters must not have invented movement. Stereo
  pan follows the source relative to the player's route/listener frame; retain level and timbre in mono.
- **Sound design:** crossfade appropriate layers (body resonance, mechanical/rolling texture, wind,
  surface or material contact). Use distinctive transient cues for real impacts, not a universal beep;
  scale by impact strength and trigger exactly once per gameplay event/phase, including when one render
  spans multiple physics steps. Keep cues coherent with visuals and non-fatiguing; leave music and other
  SFX intelligible. Prefer original synthesis or licensed recorded material, without copying game audio.
- **Resource and lifecycle discipline:** cull distant sources before expensive work; reuse bounded
  voices, buffers and routing, smooth/throttle AudioParam writes, and never allocate nodes or buffers
  per frame. Stop/disconnect finished one-shots; respect shared SFX volume, mute, pause, visibility,
  audio unlock and iOS interruption handling. Never replay stale events after resuming; do not add listeners
  or independent timers for every scenery object. Preserve performance and mono compatibility.
- **Verification:** deterministic tests must cover near/far/cutoff, elevation and sides, approaching
  vs departing including listener motion, source activation, silence off-map/muted/paused, frame-rate
  variation, one-shot order and voice budget. Verify the native Web Audio graph (e.g. offline stereo PCM
  channel levels) and real game integration on desktop and phone orientations; assess balance and
  perceived realism on speakers/headphones separately. Record actual results and missing hardware
  acceptance in TODO.md; unit tests alone cannot certify subjective sound quality.

## Traps another game hit (Eclipse Survivors, 2026-11-28)

Audited against this engine on 2026-11-28. None reproduces here today; each says why, and what
change would bring it back.

- **Pending resume blocking recovery.** Touch/pen activation is granted on `pointerup`/`touchend`, not
  `pointerdown`. `onUserActivation` also fires on touch `pointerdown`, but that is harmless here: the
  engine never waits on a pending `resume()`, and the gesture-only rebuild happens on the `pointerup`
  that follows (guard: *a tap rebuilds a context iOS left suspended*). If a "resume pending" gate is
  ever added, do not start it on touch/pen `pointerdown`.
- **Restarting healthy media on a suspended context.** All music is Web Audio synthesis today. If an
  `HTMLMediaElement` or decoded sample is added for music, a suspended or newly created `AudioContext`
  alone must never pause, seek or restart it. Keep a live source through a suspend, because its clock
  freezes with the context. Stop it only on close, mute or a real song change.
- **An unlock prompt swallowing its own click.** `#startup-music` has no click action and the app is
  `inert` behind the startup screen, so hiding it on unlock retargets nothing. A future unlock button
  that triggers navigation and removes itself must recover from its completed `click` only.
- **Failure/result sound that phone speakers cannot play.** Eclipse's defeat music was a 27–196 Hz pure
  sine and sounded silent while victory was audible. Here both outcomes return to the shared `intro`
  song. `mode-failed` sits at 205–400 Hz, and `victory` at 392 Hz and up. Keep most energy of every
  result or failure cue and song above 200 Hz. Never move a failure cue into the bass to make it sound
  sadder.

## Menu click feedback

Use the existing delegated menu cue for ordinary buttons, toggles, tabs and links. Do not add a
generic cue to each handler: a trusted pointer/touch/keyboard click plays the fallback only if the
handler did not already play a cue. A button that plays its own cue after an asynchronous action
can use `data-click-sfx="own"`. Preserve the SFX mute/volume, and keep hover, disabled controls,
programmatic clicks and continuous driving input silent.
