import { Quaternion, Vector3, type Color, type Object3D, type PerspectiveCamera } from 'three';
import { createCinematicDirector, type CinematicEnd, type CinematicPane } from './cinematic-director.ts';
import { OPENING, PRE_RACE, finishShotsForViewport } from './cinematic-shots.ts';
import { createFlightHighlightControl, createIgnitionPractical } from './cinematic-lighting.ts';
import { createOpeningPaint, openingPaintAt, OPENING_PAINT_SHOT } from './cinematic-paint.ts';
import { applyHomeArrivalDrive, createHomeArrival, type HomeArrivalCue } from './cinematic-home-arrival.ts';
import { openingLocation } from './cinematic-locations.ts';
import { createOpeningClock } from './cinematic-opening-clock.ts';
import { createNavigationMotion, type CinematicNavigationMove } from './cinematic-navigation.ts';
import { createRaceDeparture } from './cinematic-departure.ts';
import { makeVictoryGrade } from './cinematic-victory-grade.ts';
import type { CinematicRaceClock } from './cinematic-race-clock.ts';
import type { OpeningAudioCar, OpeningAudioFrame } from './cinematic-audio.ts';

export interface OpeningDrawFrame { now: number; actor?: Object3D; venue: string; road?: { player: OpeningAudioCar; pickups: readonly NonNullable<OpeningAudioFrame['pickup']>[] } | null; hdrPractical?: boolean; onIgnition?: (progress: number) => (() => void) | undefined; onArrival?: (cue: HomeArrivalCue) => (() => void) | undefined }

type Controller = ReturnType<typeof createCinematicDirector>;
type OpeningSession = { director: Controller; clock: ReturnType<typeof createOpeningClock>; sound?: (frame: OpeningAudioFrame) => void };
const initialized = new WeakMap<HTMLCanvasElement, OpeningSession>();

export function beginWorldOpening(canvas: HTMLCanvasElement, now: number, clear: (reason: CinematicEnd) => void,
  sound?: OpeningSession['sound']): Controller | null {
  const session = initialized.get(canvas);
  if (!session || session.director.active) return null;
  session.sound = sound;
  session.clock.start(now);
  session.director.start(OPENING, now, reason => { session.sound = undefined; clear(reason); });
  return session.director;
}

export interface CinematicGarageView { page: 'home' | 'studio'; section: string; vehicle: string }

export interface WorldCinematicCamera {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  player: Object3D;
  finishTint?: Color;
  allowRaceMotion: () => boolean;
  getGarageView?: () => CinematicGarageView | null;
  getScenePane?: () => CinematicPane | undefined;
  reportNavigation?: (move: CinematicNavigationMove | null) => void;
  /** The car the menu camera is framing when it is not the race player (the Garage studio car). */
  getStageActor?: () => Object3D | undefined;
  onHomeArrivalEnd?: () => void;
  withOpeningRims?: <T>(look: number, submit: () => T) => T;
}

// Without a fold pane the film is centred in the canvas: Home's own view offset never frames a film shot.
const WHOLE_FRAME: CinematicPane = { x: 0, y: 0, width: 1, height: 1 };

/** The usual World camera remains authoritative and is restored before leaving the actual draw. */
export function createWorldCinematicFrames({ canvas, camera, player, finishTint, allowRaceMotion, getGarageView, getScenePane, reportNavigation, getStageActor, withOpeningRims }: WorldCinematicCamera) {
  const opening = createCinematicDirector(), grid = createCinematicDirector(), finish = createCinematicDirector();
  const practicals = new WeakMap<Object3D, ReturnType<typeof createIgnitionPractical>>();
  const paints = new WeakMap<Object3D, ReturnType<typeof createOpeningPaint>>();
  const gradeFinish = makeVictoryGrade(finishTint);
  const arrive = createHomeArrival(), flightHighlights = createFlightHighlightControl(player);
  const facing = new Vector3(), position = new Vector3(), rotation = new Quaternion();
  const clock = createOpeningClock(), navigation = createNavigationMotion();
  const session: OpeningSession = { director: opening, clock };
  initialized.set(canvas, session);
  const homeAudio: OpeningAudioCar = { speed: 0, altitude: 0, boosting: false, drift: null };
  const openingAudio: OpeningAudioFrame = { shot: '', car: null };
  let lastPhase: string | null = null;
  let reportedMove: CinematicNavigationMove | null = null;
  let finishShots: ReturnType<typeof finishShotsForViewport> | undefined;
  // The finish film's presented pose becomes the start of the move out of Results.
  let finishSubmit: () => unknown = () => undefined;
  let finishRace: CinematicRaceClock;
  const recordFinish = () => {
    navigation.record(camera, player);
    return gradeFinish(finishRace, finish.shot, finish.progress, finishSubmit);
  };
  let finishSide = 0;
  // A race started from Home: shot 16 leaves the pose Home last presented about the car.
  const departure = createRaceDeparture();
  let gridSubmit: () => unknown = () => undefined, gridMs = 0;
  const departSubmit = () => departure.draw(camera, player, gridMs, gridSubmit);
  function render<T>(director: Controller, time: number, submit: () => T, actor = player, pane?: CinematicPane, laneX = 0): T {
    actor.getWorldPosition(position);
    actor.getWorldQuaternion(rotation);
    facing.set(0, 0, -1).applyQuaternion(rotation);
    return director.draw(time, camera, position, facing, submit, pane, laneX, allowRaceMotion());
  }
  function draw<T>(race: CinematicRaceClock, submit: () => T, frame?: OpeningDrawFrame, finishMs?: number | null, preRaceMs?: number | null, showcaseId?: string | null): T {
    if (opening.active) {
      if (race.phase === 'ready') {
        const actor = frame?.actor ?? player;
        let lighting = practicals.get(actor);
        if (!lighting) { lighting = createIgnitionPractical(actor); practicals.set(actor, lighting); }
        const practical = lighting;
        const paint = paints.get(actor) ?? createOpeningPaint(actor);
        paints.set(actor, paint);
        return render(opening, frame?.now ?? clock.latest, () => {
          if (opening.shot !== '01-awakening') practical.clear();
          // Home's desktop lens is shifted off-axis; the film's own shots are composed on the optical centre.
          // The frame that completes the film is already Home's: it keeps Home's lens.
          const homeLens = camera.filmOffset, centred = homeLens !== 0 && opening.active && opening.shot !== '12-main-menu';
          if (centred) { camera.filmOffset = 0; camera.updateProjectionMatrix(); }
          try {
            if (opening.shot === '09-rocket-flight' && frame?.venue === 'coast') return flightHighlights.draw(opening.progress, submit);
            flightHighlights.clear();
            if (opening.shot === '12-main-menu' && frame?.venue === 'home') {
              return arrive(actor, camera, opening.progress, cue => {
                applyHomeArrivalDrive(homeAudio, cue);
                const restoreLayer = frame.onArrival?.(cue);
                try { return submit(); } finally { restoreLayer?.(); }
              });
            }
            const ignite = opening.shot === '01-awakening';
            const restore = ignite ? frame?.onIgnition?.(opening.progress) : undefined;
            try {
              const look = frame?.venue === 'garage' && opening.shot === OPENING_PAINT_SHOT
                ? Math.round(openingPaintAt(opening.progress)) : 0;
              const lit = () => practical.draw(opening.shot, opening.progress, submit, ignite && frame?.hdrPractical);
              return paint.draw(opening.shot, opening.progress, () =>
                withOpeningRims && (look === 1 || look === 2) ? withOpeningRims(look, lit) : lit());
            } finally { restore?.(); }
          } finally {
            if (centred) { camera.filmOffset = homeLens; camera.updateProjectionMatrix(); }
          }
        }, actor, getScenePane?.() ?? WHOLE_FRAME);
      }
      opening.stop('cancel');
    }
    practicals.get(player)?.clear(); flightHighlights.clear();
    const menuReady = race.phase === 'ready', phaseChanged = race.phase !== lastPhase;
    lastPhase = race.phase;
    const garage = menuReady ? getGarageView?.() : null;
    const menu = menuReady || phaseChanged ? navigation.sample({
      // The committed showroom track can differ from the playable race route.
      phase: race.phase, garage: Boolean(garage), trackId: showcaseId ?? race.trackId,
      vehicle: garage?.vehicle, garagePage: garage?.page, garageSection: garage?.section,
    }, performance.now(), menuReady && allowRaceMotion()) : null;
    if (reportedMove !== (menu?.name ?? null)) {
      reportedMove = menu?.name ?? null;
      reportNavigation?.(reportedMove);
    }
    if (race.phase === 'finished' && typeof finishMs === 'number') {
      const finishPane = getScenePane?.(), shots = finishShotsForViewport(camera.aspect, Boolean(finishPane), race.result?.position === 1);
      if (!finish.active || shots !== finishShots) {
        // Latched: a coasting car that drifts over the centre line must not flip the film.
        if (!finish.active) finishSide = race.player?.x ?? 0;
        finishShots = shots;
        finish.start(shots, 0, () => {});
      }
      finishRace = race;
      finishSubmit = submit;
      return render(finish, finishMs, recordFinish as () => T, player, finishPane, finishSide);
    }
    if (finish.active) finish.stop('cancel');
    const time = race.phase === 'countdown' && typeof preRaceMs === 'number' ? preRaceMs : null;
    if (time === null) {
      if (grid.active) grid.stop('cancel');
      if (!menuReady) return submit();
      const presented = navigation.present(camera, garage ? getStageActor?.() ?? player : player, menu, submit, Boolean(menu && getScenePane?.()));
      if (!garage) departure.remember(race, navigation.presented, camera, player);
      return presented;
    }
    if (!grid.active) { grid.start(PRE_RACE, 0, () => {}); departure.begin(race); }
    const pane = getScenePane?.();
    // The authored move starts on the left. Use the outside of the actual grid lane.
    const laneX = race.grid?.find(slot => slot.id === 'YOU')?.x ?? 0;
    gridSubmit = submit;
    gridMs = time;
    return render(grid, time, departSubmit as () => T, player, pane, laneX);
  }
  return Object.assign(draw, {
    /** A rehearsal draw may use the snapshot path; audio still belongs only to submitted film frames. */
    presentOpening(frame: OpeningDrawFrame) {
      if (!opening.shot || opening.presentedElapsed === null || !session.sound) return;
      openingAudio.shot = opening.shot;
      openingAudio.car = frame.road?.player ?? (frame.venue === 'home' ? homeAudio : null);
      openingAudio.pickup = frame.road?.pickups[0];
      session.sound(openingAudio);
    },
    needsFrame(race: CinematicRaceClock, finishMs?: number | null) {
      return opening.active || finish.active || grid.active || race.phase !== lastPhase ||
        race.phase === 'ready' || race.phase === 'countdown' || (race.phase === 'finished' && typeof finishMs === 'number');
    },
    openingAt(now: number) {
      if (!opening.active) return null;
      const paced = clock.at(now), time = opening.elapsedAt(paced);
      return time === null ? null : { now: paced, location: openingLocation(time) };
    },
  });
}
