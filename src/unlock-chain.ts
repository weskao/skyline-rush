import { RACE_TRACKS } from './race-tracks.ts';

/**
 * The one top-3 unlock order: the released catalog in `RACE_TRACKS` order. A top-3 finish on a track unlocks
 * the next one. Harbor Circuit is its own mode and never joins; a Coming Soon course joins when its release
 * moves it into `RACE_TRACKS` (docs/track-lifecycle-sop.md). Guard: tests/unlock-chain.test.js.
 */
const CHAIN: readonly string[] = Object.freeze(Object.keys(RACE_TRACKS));
export const unlockChain = (): readonly string[] => CHAIN;
