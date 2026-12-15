import { skyFrame as finiteSkyFrame, skyPosition as finiteSkyPosition, type Vec3 } from './sky-track.ts';
import { tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { trackPoint as finitePoint, trackFrame as finiteFrame, trackLocalPosition as finitePosition,
  lookAheadDistance, limitLookReach } from './track-paths.ts';
import { endlessGraphRoad, endlessGraphFrame } from './endless-opening.ts';

export function createWorldTrackFrames() {
  let streaming = false, highway: ReturnType<typeof endlessGraphRoad>;
  return {
    configure(extended: boolean, authoredOpeningTrack?: string) {
      streaming = extended;
      highway = authoredOpeningTrack ? endlessGraphRoad(authoredOpeningTrack) : undefined;
      return highway;
    },
    skyPosition: (d: number, x = 0, y = 0, o = 0) => finiteSkyPosition(d, x, y, o, streaming),
    skyFrame: (d: number) => finiteSkyFrame(d, streaming),
    trackPoint: (id: string, d: number) => highway ? endlessGraphFrame(highway, d).point : finitePoint(id, d, streaming),
    trackFrame: (id: string, d: number, span = false, branch?: string) =>
      highway ? endlessGraphFrame(highway, d) : tokyoDriverFrame(branch, d) ?? finiteFrame(id, d, streaming, span),
    trackLocalPosition: (id: string, d: number, x = 0, y = 0, o = 0, out?: Vec3) =>
      finitePosition(id, d, x, y, o, streaming, out),
    lookAhead(id: string, distance: number, reach: number) {
      const road = highway;
      return road ? limitLookReach(m => endlessGraphFrame(road, distance + m).forward, reach) :
        lookAheadDistance(id, distance, reach, streaming);
    },
  };
}
