import { createRace as createBareRace, setLayoutSeed, RACE_TRACKS } from './game.js';
import { createCheckpointRush } from './checkpoint-rush.ts';
import { roadObstacles, endlessRoadObstacles } from './world-tour-scene.js';
import { movingTokyoTrain, tokyoTrainState } from './tokyo-train-motion.ts';
import { tokyoBridgeRoofs, tokyoLineTrainCentre } from './tokyo-rail-bridge.ts';
import { assignTrafficVehicles } from './tokyo-traffic-vehicles.ts';
import type { TokyoRecoveryTimetable } from './tokyo-layer-recovery.ts';
import type { VehicleBody } from './tokyo-traffic-vehicles.ts';

type BareRace = ReturnType<typeof createBareRace>;
type AppRace = Omit<BareRace, 'props' | 'checkpoint'> & {
  props: ReturnType<typeof roadObstacles>; checkpoint: BareRace['checkpoint'] | ReturnType<typeof createCheckpointRush>;
  traffic: (BareRace['traffic'][number] & { kind?: string; body?: VehicleBody })[];
  endless?: unknown; streamProps?: (distance: number) => void; moveProps?: (race: { elapsed: number }) => void;
  tokyoRecoveryTimetable?:TokyoRecoveryTimetable;
  roofs?: ReturnType<typeof tokyoBridgeRoofs>;
};

// Every race in the app places its rings and pickups anew (tests and tools keep the repeatable track seed).
const benchmarkParams = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const benchmarkSeed = benchmarkParams?.get('perf') === 'deep' ? benchmarkParams.get('seed') : null;
setLayoutSeed(() => benchmarkSeed !== null && /^\d+$/.test(benchmarkSeed) && Number(benchmarkSeed) <= 0xffffffff
  ? Number(benchmarkSeed) : (Math.random() * 2 ** 32) >>> 0);

// World Tour scenery that reaches into the road is solid in the simulation too.
export function createRace(...args: Parameters<typeof createBareRace>): AppRace {
  const created = createBareRace(...args) as unknown as AppRace;
  created.props = roadObstacles(created.trackId);
  if (created.trackId === 'tokyo' && !created.endless) {
    const train = movingTokyoTrain(created.props, created.layoutSeed); created.props = train.props; created.moveProps = train.move;
    // Read-only future poses for a covered reset. The solver never moves live props or changes schedules.
    created.tokyoRecoveryTimetable={
      trainAt:time=>tokyoTrainState(created.layoutSeed,time),
      lineAt:(bridge,time)=>tokyoLineTrainCentre(bridge,created.layoutSeed,time),
    };
    created.roofs = tokyoBridgeRoofs(); // every rail line over the road is a drivable deck
  }
  assignTrafficVehicles(created); // a map's own traffic (Tokyo's buses and taxis) among the shared styles
  if (created.endless) { created.streamProps = distance => { created.props = endlessRoadObstacles(created.trackId, distance, created.mode === 'endless'); }; created.streamProps(0); }
  if (created.checkpoint && created.props.length)
    created.checkpoint = createCheckpointRush(RACE_TRACKS[created.trackId as keyof typeof RACE_TRACKS], created.props);
  return created;
}
