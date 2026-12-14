import { createRaceHalfway, type HalfwayCue, type HalfwayRace } from './race-halfway.ts';
import { crossedFinishLine } from './race-finish.js';
import { finishCoastLimit, type FinishCoastRace } from './finish-coast.ts';
import { POST_RACE, createGridCutPlayback } from './cinematic-shots.ts';
import { createRacePrelude } from './race-prelude.ts';
import type { CinematicRaceClock } from './cinematic-race-clock.ts';
export { bindRacePreludeUI } from './race-prelude-ui.ts';
export { bindFinishCinematicUI } from './finish-cinematic-ui.ts';

// Presentation time is independent of the fixed-step race clock and saved result.
type PresentedRace = HalfwayRace & FinishCoastRace & { player: { speed: number }; result?: object | null };
interface PresentationState {
  results: boolean;
  finishDistance: number;
  finishProgress: number;
  finishCameraMs: number | null;
  finishBackdropMs: number | null;
  preRaceCameraMs: number | null;
  /** The film owns the screen: false while a loader still covers its warm-up frame. */
  preRaceFilm: boolean;
  count: number;
  goPush: number;
  halfway: HalfwayCue | null;
  halfwayStarted: boolean;
}
interface FinishCameraOptions {
  finishCamera?: () => boolean;
  racePrelude?: () => boolean;
  showPreludeSkip?: (visible: boolean) => void;
  showPreludeLight?: (opacity: number) => void;
  showFinishSkip?: (visible: boolean) => void;
}
const FINISH_CAMERA_MS = POST_RACE.reduce((ms, shot) => ms + shot.ms, 0);
const FINISH_CAMERA_SECONDS = FINISH_CAMERA_MS / 1000;
export function createPresentation(onHalfway?: (cue: HalfwayCue | null, leaving: boolean) => void, cinematic: FinishCameraOptions = {}) {
  const halfway = createRaceHalfway(), prelude = createRacePrelude(), preludeCut = createGridCutPlayback();
  let previousRace: PresentedRace | undefined;
  let previousPhase: string | null | undefined;
  let finish = 0, finishTravel = 0, finishClearance = 0, finishMode: 'legacy' | 'cinematic' | 'skipped' = 'legacy';
  let submittedFinishMs: number | null = null;
  let go = 1;
  let trackCovered = false;
  const state: PresentationState = { results: false, finishDistance: 0, finishProgress: 0, finishCameraMs: null, finishBackdropMs: null, preRaceCameraMs: null, preRaceFilm: false, count: 0, goPush: 0, halfway: null, halfwayStarted: false };
  const showFilm = (visible: boolean) => { state.preRaceFilm = visible; cinematic.showPreludeSkip?.(visible); };
  return {
    beforeCountdown(race: CinematicRaceClock, elapsed: number, calm: boolean, waiting: boolean, covered = false) {
      trackCovered = covered;
      const held = waiting || covered;
      state.preRaceCameraMs = prelude.frame(race, elapsed, !calm && !!cinematic.racePrelude?.(), held);
      showFilm(state.preRaceCameraMs !== null && !held);
      // A draw can clear readiness later in this same frame, before the prelude has been offered.
      return held || prelude.hold;
    },
    // Only a submitted frame reaches here: the film's first frame takes the screen in the task that drew it.
    afterDraw() {
      if (!trackCovered && state.preRaceCameraMs !== null) showFilm(true);
      cinematic.showPreludeLight?.(preludeCut(state.preRaceCameraMs));
      if (state.finishCameraMs !== null) submittedFinishMs = state.finishCameraMs;
    },
    skipPrelude() { prelude.skip(); },
    skipFinish() { if (finishMode === 'cinematic') finishMode = 'skipped'; },
    update(race: PresentedRace, dt: number, calm = false, elapsedFrameTime = dt): PresentationState {
      if (race !== previousRace) { previousRace = race; previousPhase = null; finish = 0; finishMode = 'legacy'; submittedFinishMs = null; go = 1; }
      if (previousPhase === 'countdown' && race.phase === 'racing') go = 0;
      if (race.phase === 'racing') go = Math.min(1, go + dt / 0.6);
      const completed = race.phase === 'finished';
      const enteredFinish = completed && previousPhase !== 'finished';
      if (enteredFinish) {
        finishMode = crossedFinishLine(race.result) && !calm && cinematic.finishCamera?.() ? 'cinematic' : 'legacy';
        finish = 0;
        submittedFinishMs = null;
        finishTravel = (race.player.speed || 0) * 0.12 * 0.6;
        finishClearance = finishCoastLimit(race, finishTravel);
      }
      if (completed && finishMode === 'cinematic' && (calm || !cinematic.finishCamera?.())) finishMode = 'skipped';
      const gate = finishMode === 'cinematic' ? FINISH_CAMERA_SECONDS : 0.6;
      if (completed) finish = calm ? Math.max(finish, gate + 1.2)
        : finishMode === 'skipped' ? Math.max(finish, gate + 1.2)
        : finish + (finishMode === 'cinematic' ? (enteredFinish ? 0 : Math.max(0, elapsedFrameTime)) : dt);
      else finish = 0;
      state.results = completed && finish >= gate;
      state.finishCameraMs = completed && finishMode === 'cinematic' && !state.results ? finish * 1000 : null;
      // A slow frame can skip the authored endpoint. Reuse the last image that actually had a finish camera.
      state.finishBackdropMs = state.results && finishMode === 'cinematic' ? submittedFinishMs ?? FINISH_CAMERA_MS - 1 : null;
      cinematic.showFinishSkip?.(state.finishCameraMs !== null);
      state.finishProgress = completed && !calm ? Math.min(1, finish / 0.6) : 0;
      state.finishDistance = Math.min(finishClearance, finishTravel * state.finishProgress * (2 - state.finishProgress));
      state.count = completed && (calm || finishMode === 'skipped') ? 1 : Math.max(0, Math.min(1, (finish - gate) / 1.2));
      state.goPush = !calm && race.phase === 'racing' && go < 1 ? Math.sin(go * Math.PI) : 0;
      const milestone = halfway(race, elapsedFrameTime);
      state.halfway = milestone.cue;
      state.halfwayStarted = milestone.started;
      onHalfway?.(milestone.cue, milestone.leaving);
      previousPhase = race.phase;
      return state;
    },
  };
}
