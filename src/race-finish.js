import { stepCheckpointRush } from './checkpoint-rush.ts';
import { scoreStuntAttack } from './stunt-attack.ts';
import { stepElimination } from './elimination.ts';
import { finishEndless } from './endless-highway.ts';
import { stepCircuit } from './circuit-laps.ts';
import { stepRivalAttacks } from './item-attacks.ts';
import { raceCompletion } from './race-objectives.ts';
import { courseFinished, PLAYER_ID } from './course-race-step.ts';

// Key the live cue by the current result, not by the reusable race or its serialized state.
const routeFinishResults = new WeakSet();

/** @param {object | null} [result] */
export function crossedFinishLine(result) {
  return !!result && routeFinishResults.has(result);
}

function routeFinishTime(race, previousDistance, dt) {
  const elapsed = race.elapsed;
  if (race.course) {
    const fraction = race.course.cars.get(PLAYER_ID).finishFraction;
    return Number.isFinite(fraction) && fraction >= 0 && fraction <= 1 ? elapsed - dt + dt * fraction : elapsed;
  }
  const remaining = race.length - previousDistance, travelled = race.player.distance - previousDistance;
  // Recovery can observe a crossed line without a new sweep. Divide only with
  // a real crossing interval; NaN would otherwise put the player ahead of everyone.
  return travelled > 0 && remaining >= 0 && remaining <= travelled ? elapsed - dt + dt * remaining / travelled : elapsed;
}

// End of stepRace: player completion and the result object. H5: a graph course completes at its FINISH gate
// crossing, timed by that sweep's node-plane fraction (spec §6); every other track keeps the 1D rule.
export function finishRace(race, previousDistance, dt) {
  const car = race.player;
  const completion = raceCompletion(race, courseFinished(race, car));
  if (completion.done) {
    const finishTime = race.circuit?.player.finishTime ?? (completion.reason === 'timer' ? race.stuntLimit : completion.reason === 'expired' ? race.elapsed :
      routeFinishTime(race, previousDistance, dt));
    const position = 1 + race.rivals.filter(rival => rival.finishTime !== null && rival.finishTime < finishTime).length;
    car.distance = Math.min(car.distance, race.length); // An expired timer must not teleport the car to the finish.
    race.elapsed = finishTime;
    const score = Math.round(car.score);
    race.result = { position, time: finishTime, collisions: car.collisions, nearMisses: car.nearMisses,
      nitroUses: car.nitroUses, nitroChain: car.nitroChain, longestCombo: car.longestCombo,
      rings: car.rings, perfectLines: car.perfectLines, fuelOuts: car.fuelOuts, gapFalls: car.falls, score,
      stars: score >= race.length * 0.5 ? 3 : score >= race.length * 0.25 ? 2 : 1,
      success: race.checkpoint ? !race.checkpoint.expired && race.checkpoint.passed === race.checkpoint.gates.length :
        race.elimination ? position === 1 : !(race.mode === 'time' && race.config.clean && car.collisions > 0),
      ...(race.circuit ? { lapTimes: race.circuit.player.lapTimes } : {}),
      ...(race.mode === 'stunt' || race.elimination ? { endReason: completion.reason } : {}) };
    if (race.elimination) race.elimination.outcome = position === 1 ? 'won' : 'lost';
    // The finish-line film belongs to a crossing, not to time or survival outcomes.
    if (completion.reason === 'route') routeFinishResults.add(race.result);
    race.phase = 'finished';
    car.thrusting = false;
    car.boosting = false;
  }
}

export function finishRecoveryFrame(race, dt, previousDistance = race.player.distance) {
  const car = race.player;
  if (race.checkpoint) stepCheckpointRush(race.checkpoint, car.distance, car, dt);
  if (race.styleAttack) scoreStuntAttack(race.styleAttack, car, 0, dt, race.elapsed);
  finishRaceFrame(race, previousDistance, dt, true);
}

export function finishRaceFrame(race, previousDistance, dt, recovering = false) {
  const car = race.player;
  if (race.elimination) {
    // If the line and knockout fall inside one step, settle whichever happened first.
    if (courseFinished(race, car) && routeFinishTime(race, previousDistance, dt) <= race.elimination.nextAt) {
      finishRace(race, previousDistance, dt);
      return;
    }
    const knockout = stepElimination(race.elimination,race);
    if (knockout?.outcome) {
      race.result = {position:knockout.outcome === 'won' ? 1 : race.rivals.length + 1, time:race.elapsed,
        success:knockout.outcome === 'won', score:Math.round(car.score),
        collisions:car.collisions, nearMisses:car.nearMisses, nitroUses:car.nitroUses,
        rings:car.rings, perfectLines:car.perfectLines, stars:1};
      race.phase='finished'; car.speed=0; car.thrusting=false; car.boosting=false;
      return;
    }
  }
  if (finishEndless(race)) return;
  if (!recovering) stepCircuit(race, dt);
  finishRace(race, previousDistance, dt);
  if (!recovering) stepRivalAttacks(race);
}
