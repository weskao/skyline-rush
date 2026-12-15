import { chooseCoursePadSeat } from './course-pad-recovery.ts';
import { chooseDeckLayerSeat } from './deck-layer-recovery.ts';
import { chooseTokyoRailSeat } from './tokyo-layer-recovery.ts';
import { advanceRoadRecovery } from './road-falls.ts';
import { placeCourseRecovery } from './course-race-step.ts';
import { clearSeat } from './safe-seat.ts';
import { clearRecoveryContacts } from './player-contacts.js';
import { reanchorCircuitPlayer } from './circuit-laps.ts';
import { tickItemCooldown } from './active-items.ts';
import { MYSTERY_EFFECTS } from './ring-layout.ts';
import { stepRaceWorld } from './race-rivals.js';
import { finishRecoveryFrame } from './race-finish.js';

/** Advance the covered reset, settle at a validated seat, and keep the race clock running. */
export function stepRecoveryFrame(race, dt, roadLimit) {
  race.elapsed += dt;
  const recovery=race.player.recovery;
  if((recovery.seat.tokyoRail||recovery.seat.deckLayer||recovery.seat.coursePad)&&!recovery.reseated&&recovery.elapsed+dt>=recovery.transferAt){
    const fit=recovery.seat.tokyoRail?chooseTokyoRailSeat(race,recovery):
      recovery.seat.coursePad?chooseCoursePadSeat(race,recovery,roadLimit):chooseDeckLayerSeat(race,recovery);
    recovery.waitingForSafeSeat=!fit;
    if(fit)Object.assign(recovery.seat,fit);
    else recovery.transferAt+=dt; // Keep the camera covered until the original layer has a safe seat.
  }
  const seat = advanceRoadRecovery(race.player, dt);
  if (seat) {
    if (seat.course) placeCourseRecovery(race, seat.course);
    else if(!seat.placement)race.player.distance = seat.distance = clearSeat(race, seat.distance); // every road seat, every chooser
    clearRecoveryContacts(race.player); reanchorCircuitPlayer(race);
  }
  if (race.config.activeItems || race.config.bonusGates) tickItemCooldown(race.player, dt);
  for (const name of MYSTERY_EFFECTS) race.player.effects[name] = Math.max(0, race.player.effects[name] - dt);
  stepRaceWorld(race, dt);
  return finishRecoveryFrame(race, dt);
}
