import { RACE_TRACKS } from '../../src/race-tracks.ts';
import { trackFrame } from '../../src/track-paths.ts';
import { TOKYO_TOWER, tokyoPlacements } from '../../src/tokyo-layout.ts';

const { length, sections } = RACE_TRACKS.tokyo;
const step = 4;
const blenderAxes = ([x, y, z]) => [x, -z, y];
const frames = Array.from({ length: (length + 1656) / step + 1 }, (_, index) => {
  const station = index * step;
  const { point: { x, y, z }, right, forward, up } = trackFrame('tokyo', station, true);
  return [blenderAxes([x, y, z]), blenderAxes(right), blenderAxes(forward), blenderAxes(up)];
});
process.stdout.write(JSON.stringify({ step, length, sections, frames, tower: TOKYO_TOWER, placements: tokyoPlacements() }));
