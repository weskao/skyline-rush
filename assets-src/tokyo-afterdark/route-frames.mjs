import { RACE_TRACKS } from '../../src/race-tracks.ts';
import { trackFrame } from '../../src/track-paths.ts';
import { tokyoDriverFrame } from '../../src/tokyo-shortcuts.ts';
import { tokyoShortcutMeshes } from '../../src/tokyo-shortcut-road.ts';
import { TOKYO_TOWER, tokyoPlacements } from '../../src/tokyo-layout.ts';

const { length, sections } = RACE_TRACKS.tokyo;
const step = 4;
const blenderAxes = ([x, y, z]) => [x, -z, y];
const blenderFrame = ({ point: { x, y, z }, right, forward, up }) =>
  [blenderAxes([x, y, z]), blenderAxes(right), blenderAxes(forward), blenderAxes(up)];
const frames = Array.from({ length: (length + 1656) / step + 1 }, (_, index) => {
  const station = index * step;
  return blenderFrame(trackFrame('tokyo', station, true));
});
process.stdout.write(JSON.stringify({ step, length, sections, frames, tower: TOKYO_TOWER, placements: tokyoPlacements().map(item => item.branch ? {
  ...item, frame: blenderFrame(tokyoDriverFrame(item.branch, item.at)),
} : item), shortcutMeshes: tokyoShortcutMeshes() }));
