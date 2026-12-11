import { createRace, startRace } from './game.js';
import { DRIFT_MIN_SPEED, DRIFT_BLEED, DRIFT_FIRST_TIER, driftTier } from './drive-rules.ts';
import { createTutorialManeuverState, type ManeuverSnapshot } from './tutorial-maneuver-state.ts';
import { isGateStep, placeGate, judgeGate, gateGuide, placeBoostStretch, BOOST_LIMIT, type GateRing } from './tutorial-gates.ts';
import { tutorialCue } from './tutorial-cues.ts';
import type { EndlessState } from './endless-highway.ts';

export const TUTORIAL_STEPS = Object.freeze(['throttle', 'left', 'right', 'brake', 'drift', 'fly', 'land', 'boost', 'airChain', 'barrelRoll', 'nitro'] as const);
export type TutorialStep = typeof TUTORIAL_STEPS[number];
export interface TutorialInput {
  throttle?: boolean; brake?: boolean; steer?: number;
  fly?: boolean; boost?: boolean; nitro?: boolean;
  /** Marks throttle supplied by AUTO so stepRace can detect inactivity. */
  autoThrottle?: boolean;
  /** v0.33.0 flat-road lane assist; the simulation decides where it applies. */
  laneAssist?: boolean;
}

// Success feedback stays on screen this long after a lesson clears.
export const CLEARED_SECONDS = 1.4; // long enough to read the pass toast
// Only these lessons ask for a sustained 0.4 s hold; the rest complete on a real engine event.
const HELD_STEPS: readonly string[] = ['throttle', 'fly'];
const BRAKE_CRAWL = 25; // m/s: a held brake still reaches the gate in a few seconds
// m/s: a drift ends below DRIFT_MIN_SPEED, so it must start fast enough to outlast its bleed to the first payout.
const DRIFT_ENTRY = DRIFT_MIN_SPEED + DRIFT_BLEED * DRIFT_FIRST_TIER;
const driftProgress = (time: number): number => driftTier(time) ? 1 : time / DRIFT_FIRST_TIER;
// m behind the car a collected gate ring stays in race.rings: audio and effects read hits after the step.
const SPENT_RING_METERS = 60;

// AUTO passes lesson 1 by itself, so its copy stays up this long first.
const AUTO_READ_SECONDS = 3;

/**
 * The race's AUTO rule: an automatic throttle; a held throttle is the player's own. An ordinary race (not a lesson)
 * also forwards AUTO as the v0.33.0 lane assist.
 */
export function prepareTutorialInput(input: TutorialInput, autoOn: boolean, ordinaryRace = false): TutorialInput {
  if (autoOn && !input.brake && !input.throttle) input.throttle = input.autoThrottle = true;
  if (ordinaryRace) input.laneAssist = autoOn;
  return input;
}

export function createInteractiveTutorial(isAuto: () => boolean = () => false) {
  // The legacy JS engine infers its optional config as null; use a typed adapter
  // until createRace itself is converted, without changing the runtime call.
  const tutorialRace = createRace as unknown as (
    trackId: string,
    config: { mode: 'free'; traffic: 'off'; items: false; collision: 'relaxed' }
  ) => ReturnType<typeof createRace>;
  const race = tutorialRace('coast', { mode: 'free', traffic: 'off', items: false, collision: 'relaxed' });
  race.objective = Object.freeze({ type: 'no-auto-finish' as const }); // a lesson never ends the run
  // The Endless Highway road without its encounters: the practice road never runs out.
  (race as typeof race & { endless?: EndlessState }).endless = { chunk: 0, milestones: 0, practice: true };
  race.sections.length = 0;
  (race as typeof race & { standingStart?: boolean }).standingStart = true; // GO does not roll the car: THROTTLE does, held or from AUTO
  const rings = race.rings = [] as GateRing[] as typeof race.rings;
  race.rivals = [];
  race.traffic = [];
  startRace(race);
  const car = race.player;
  let clears = 0, clearedStep: TutorialStep | null = null, clearedReward = 0;
  let index = 0, held = 0, previousElapsed = race.elapsed, celebrate = 0, skipRequested = false;
  let gate: GateRing[] | null = null, retryReason: string | null = null, drifted = false, finishing = false;
  let stretch: { start: number; end: number } | null = null, enteredAt: number | null = null;
  let maneuver: ReturnType<typeof createTutorialManeuverState> | null = null;
  let autoRead = 0, throttleHeld = false, brakeHeld = false;
  const snapshot = (): ManeuverSnapshot => ({
    altitude: car.altitude, thrusting: car.thrusting, flightBoosted: car.flightBoosted,
    poweredFlightTime: car.poweredFlightTime, flick: car.flick,
    landing: car.landing, trick: car.trick, trickPayout: car.trickPayout,
    nitroUses: car.nitroUses, nitroTime: car.nitroTime, braking: car.braking, speed: car.speed,
  });

  function prepare() {
    const step = TUTORIAL_STEPS[index];
    // Speed is the player's own from the standing start on: a lesson snap read as a sudden jump.
    if (index === 0) car.x = car.steering = car.speed = 0;
    car.fuel = 100;
    car.exhausted = false;
    car.flyBuffer = 0;
    if (TUTORIAL_STEPS[index - 1] !== 'drift') car.nitro = step === 'nitro' || step === 'airChain' ? 1 : 0;
    car.nitroTime = 0;
    car.nitroHeld = false;
    if (TUTORIAL_STEPS[index - 1] !== 'drift') car.miniBoost = 0;
    car.drift = car.driftHold = car.trick = null;
    // Lesson changes never move the car (user, 2026-11-08): only rings and lesson state change.
    if (step === 'drift') car.driftPayout = null;
    if (step !== 'land') {
      // A fresh exercise must never inherit an earlier flight's chain credit.
      car.poweredFlightTime = 0;
      car.flightBoosted = false;
    }
    if (step === 'barrelRoll') {
      // Clear old flick history, but preserve the held steering sign: clearing
      // it fabricates a new input edge when the key remains pressed.
      car.flick = null;
    }
    keepSpentRings();
    gate = retryReason = stretch = enteredAt = null;
    if (isGateStep(step)) rings.push(...(gate = placeGate(step, car.distance, car.speed)));
    if (step === 'boost') placeStretch();
    drifted = finishing = false;
    maneuver = step === 'airChain' || step === 'barrelRoll' || step === 'nitro'
      ? createTutorialManeuverState(step, snapshot()) : null;
    held = 0;
  }
  function keepSpentRings(): void {
    let kept = 0;
    for (const ring of rings) if (ring.hit && ring.distance > car.distance - SPENT_RING_METERS) rings[kept++] = ring;
    rings.length = kept;
  }
  function placeStretch(): void {
    const rows = placeBoostStretch(car.distance, car.speed);
    rings.push(...rows);
    stretch = { start: rows[0]!.distance, end: rows[rows.length - 1]!.distance };
    enteredAt = null;
  }
  /** Boost lesson: reach the stretch's end within BOOST_LIMIT of entering it; a timeout re-arms a stretch ahead. */
  function judgeStretch(): boolean {
    if (!stretch) return false;
    if (enteredAt === null) {
      if (car.distance >= stretch.start) { enteredAt = race.elapsed; retryReason = null; }
      return false;
    }
    const used = race.elapsed - enteredAt;
    if (used > BOOST_LIMIT) { retryReason = 'timeout'; keepSpentRings(); placeStretch(); return false; }
    return car.distance >= stretch.end;
  }
  const countdown = (): number | null =>
    stretch && TUTORIAL_STEPS[index] === 'boost' ? enteredAt === null ? BOOST_LIMIT : Math.max(0, BOOST_LIMIT - (race.elapsed - enteredAt)) : null;
  prepare();
  function advance(cleared: boolean): void {
    if (cleared) {
      clears++;
      clearedStep = TUTORIAL_STEPS[index]!;
      const paid = clearedStep === 'barrelRoll' ? car.trickPayout : clearedStep === 'drift' ? (car as unknown as { driftPayout: { nitro: number } | null }).driftPayout : null;
      clearedReward = paid?.nitro ?? 0;
    }
    index++;
    if (index < TUTORIAL_STEPS.length) prepare();
    else rings.length = 0;
    celebrate = cleared && index < TUTORIAL_STEPS.length ? CLEARED_SECONDS : 0;
  }
  const effectRunning = (): boolean => car.miniBoost > 0 || car.nitroTime > 0;
  function judgeGateStep(step: string): boolean {
    if (!isGateStep(step) || !gate || car.distance < gate[0]!.distance) return false;
    const result = judgeGate(step, gate, car);
    keepSpentRings();
    gate = null;
    if (result === 'pass') return true;
    retryReason = result;
    return false;
  }

  return {
    race,
    get index() { return index; },
    get step() { return TUTORIAL_STEPS[index] ?? null; },
    get progress() {
      if (index === TUTORIAL_STEPS.length || finishing) return 1;
      if (TUTORIAL_STEPS[index] === 'throttle' && isAuto()) return Math.min(1, autoRead / AUTO_READ_SECONDS);
      if (TUTORIAL_STEPS[index] !== 'drift') return maneuver?.progress ?? Math.min(1, held / .4);
      const drift = (car as unknown as { drift: { time: number } | null }).drift ?? car.driftHold?.reward;
      return driftProgress(drift?.time ?? 0);
    },
    get coachPhase() {
      if (finishing) return 'finishing';
      const phase = maneuver?.phase ?? (retryReason ? 'retry' : 'ready');
      return celebrate > 0 && phase === 'ready' ? 'cleared' : phase; // a live cue (airborne, retry) wins over the praise
    },
    get coachReason() { return finishing ? null : maneuver ? maneuver.reason : retryReason; },
    get guide() {
      const dir = gate ? gateGuide(gate, car.x) : stretch || TUTORIAL_STEPS[index] === 'throttle' ? 'ahead' : '';
      return dir === 'ahead' && TUTORIAL_STEPS[index] === 'brake' ? 'slow' : dir; // braking is not "go ahead"
    },
    /** Boost lesson seconds left, the full limit before the stretch starts; null in other lessons. */
    get countdown() { return countdown(); },
    /** Lessons passed (skips excluded): one chime each. */
    get clears() { return clears; },
    /** The lesson the pass toast names while its praise is up, else null. */
    get clearedStep() { return celebrate > 0 ? clearedStep : null; },
    /** NITRO charges the cleared lesson paid (drift, barrel roll), else 0. */
    get clearedReward() { return clearedReward; },
    /** Live toast: the next control and its timing, read from the engine state. */
    get cue() {
      return tutorialCue({ step: TUTORIAL_STEPS[index] ?? null, phase: this.coachPhase, car, countdown: countdown(),
        stretchEntered: enteredAt !== null, driftEntry: DRIFT_ENTRY, auto: isAuto(), throttleHeld, brakeHeld });
    },
    /** Applied on the next racing tick, so completion still flows through update(). */
    skip(): void { if (index < TUTORIAL_STEPS.length) skipRequested = true; },
    get complete() { return index === TUTORIAL_STEPS.length; },
    update(input: unknown, dt: number): void {
      if (race.phase !== 'racing' || !Number.isFinite(dt) || dt <= 0 || race.elapsed <= previousElapsed) return;
      previousElapsed = race.elapsed;
      const controls: TutorialInput = input && typeof input === 'object' ? input as TutorialInput : {};
      if (index === TUTORIAL_STEPS.length) return; // finished: a free cruise on the endless road
      if (skipRequested) { skipRequested = false; advance(false); return; }
      // A cleared lesson waits until its boost or NITRO has fully played out (user, 2026-11-08).
      if (finishing) { if (!effectRunning()) advance(true); return; }
      const step = TUTORIAL_STEPS[index]!;
      // Practice-only supply: the air chain lesson never runs out of FLY, BOOST or NITRO.
      if (step === 'airChain') { car.fuel = 100; car.exhausted = false; car.nitro = Math.max(car.nitro, 1); }
      // Keep the braking exercise rolling toward its gate: a held brake crawls through, a released one re-accelerates.
      if (step === 'brake' && car.braking && car.speed < BRAKE_CRAWL) car.speed = BRAKE_CRAWL;
      // A miss re-arms a fresh gate ahead.
      if (isGateStep(step) && !gate) rings.push(...(gate = placeGate(step, car.distance, car.speed)));
      // Display-only: the praise stays up briefly, but input during it still counts toward the next lesson.
      if (celebrate > 0) celebrate -= Math.min(dt, .05);
      let valid = false;
      if (step === 'throttle') {
        const auto = isAuto();
        autoRead = auto ? autoRead + Math.min(dt, .05) : 0; // turning AUTO back on shows its copy afresh
        throttleHeld = controls.throttle === true;
        brakeHeld = controls.brake === true;
        valid = car.speed > 5 && (auto ? autoRead >= AUTO_READ_SECONDS : throttleHeld);
      }
      else if (isGateStep(step)) valid = judgeGateStep(step);
      else if (step === 'boost') valid = judgeStretch();
      else if (step === 'drift') {
        valid = !!(car as unknown as { driftPayout: { nitro: number } | null }).driftPayout && car.miniBoost > 0; // any tier pays
        if (car.drift || car.driftHold) { drifted = true; retryReason = null; }
        else if (drifted && !valid) { drifted = false; retryReason = 'short'; } // released before the first payout tier
        // Lessons keep the player's speed, so a drift tried at crawl speed only brakes: say why.
        else if (!valid && controls.brake && controls.steer && car.altitude === 0 && car.speed < DRIFT_ENTRY) retryReason = 'slow';
      }
      else if (step === 'fly') valid = controls.fly === true && car.altitude > 1;
      else if (step === 'land') valid = !controls.fly && car.altitude < .15;
      else if (step === 'airChain' || step === 'barrelRoll' || step === 'nitro') {
        valid = maneuver!.update(snapshot(), dt);
        // In practice only, braking ends the spent sprint immediately; race physics are unchanged.
        if (step === 'nitro' && car.braking && maneuver!.phase === 'retry') car.nitroTime = 0;
        if (step === 'nitro' && maneuver!.phase === 'retry' && !controls.nitro && car.nitroTime <= 0) {
          // Practice-only retry after a spent, incomplete sprint: never mint
          // a charge in normal races or while the NITRO key is still held.
          car.nitro = 1;
          maneuver = createTutorialManeuverState('nitro', snapshot());
        }
      }
      held = valid ? held + Math.min(dt, .05) : 0;
      if (valid && (held >= .4 || step === 'throttle' && isAuto() || !HELD_STEPS.includes(step))) {
        if (effectRunning()) finishing = true;
        else advance(true);
      }
    },
  };
}
