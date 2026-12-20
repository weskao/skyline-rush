// Long synthesized cues render ahead of time, never on the frame that needs them.
import { warmVictoryCrowd } from './finish-crowd-audio.ts';
import { prewarmRaceStart } from './race-start-audio.ts';

/**
 * Called once per `sound.update`: the win cheer warms from any frame before a finish (its own idle slices),
 * and the 3-2-1-GO call takes one short render step on a quiet frame outside racing.
 */
export function warmRenderedCues(phase: string, audible: boolean, quietFrame: boolean): void {
  if (!audible || phase === 'finished') return;
  warmVictoryCrowd();
  if (quietFrame && phase !== 'racing') prewarmRaceStart();
}
