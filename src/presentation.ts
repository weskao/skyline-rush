import { createRaceHalfway, type HalfwayCue, type HalfwayRace } from './race-halfway.ts';

import { physicalGap } from './circuit-track.ts';
import { courseCarGap } from './course-race.ts';
import { bodiesShareHeight, vehicleContactSize } from './vehicle-contact-size.js';

// Presentation time is independent of the fixed-step race clock and saved result.
type FinishVehicle = { distance: number; x: number; altitude: number; id?: string; name?: string; finishTime?: number | null };
type PresentedRace = HalfwayRace & {
  trackId?: string;
  player: { speed: number; x?: number; altitude?: number };
  rivals?: FinishVehicle[];
  traffic?: FinishVehicle[];
};

// The race snapshot is frozen after FINISH. The visual coast may only consume
// the space left by the actual collision solver, never overlap another body.
function finishCoastLimit(race: PresentedRace): number {
  const { player, course } = race;
  if (player.distance === undefined) return Infinity;
  const body = vehicleContactSize(race, player);
  let limit = Infinity;
  for (const fleet of [race.rivals, race.traffic]) for (const other of fleet ?? []) {
    if (!bodiesShareHeight(player, other)) continue;
    const size = vehicleContactSize(race, other);
    if (Math.abs((player.x ?? 0) - other.x) >= body.halfWidth + size.halfWidth) continue;
    const graphCar = other.id && course?.cars.get(other.id);
    if (course && (!graphCar || (graphCar.travel.finished && other.finishTime == null))) continue;
    const gap = course ? courseCarGap(course, 'YOU', other.id!) : physicalGap(race.trackId ?? '', player.distance, other.distance);
    if (gap !== null && gap >= 0) limit = Math.min(limit, Math.max(0, gap - body.front - size.rear - 0.03));
  }
  return limit;
}
interface PresentationState {
  results: boolean;
  finishDistance: number;
  finishProgress: number;
  count: number;
  goPush: number;
  halfway: HalfwayCue | null;
  halfwayStarted: boolean;
}
export function createPresentation(onHalfway?: (cue: HalfwayCue | null, leaving: boolean) => void) {
  const halfway = createRaceHalfway();
  let previousRace: PresentedRace | undefined;
  let previousPhase: string | null | undefined;
  let finish = 0, finishLimit = Infinity;
  let go = 1;
  const state: PresentationState = { results: false, finishDistance: 0, finishProgress: 0, count: 0, goPush: 0, halfway: null, halfwayStarted: false };
  return {
    update(race: PresentedRace, dt: number, calm = false, elapsedFrameTime = dt): PresentationState {
      if (race !== previousRace) { previousRace = race; previousPhase = null; finish = 0; go = 1; }
      if (previousPhase === 'countdown' && race.phase === 'racing') go = 0;
      if (race.phase === 'racing') go = Math.min(1, go + dt / 0.6);
      if (race.phase === 'finished') {
        if (previousPhase !== 'finished') finishLimit = finishCoastLimit(race);
        finish = calm ? Math.max(finish, 1.8) : finish + dt;
      } else finish = 0;
      state.results = race.phase === 'finished' && finish >= 0.6;
      state.finishProgress = race.phase === 'finished' && !calm ? Math.min(1, finish / 0.6) : 0;
      state.finishDistance = Math.min(finishLimit, (race.player.speed || 0) * 0.12 * 0.6 * state.finishProgress * (2 - state.finishProgress));
      state.count = Math.max(0, Math.min(1, (finish - 0.6) / 1.2));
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
