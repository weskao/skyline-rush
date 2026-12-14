import { RACE_TRACKS } from '../../src/race-tracks.ts';
import { trackFrame } from '../../src/track-paths.ts';
import { TOKYO_SHORTCUTS, tokyoDriverFrame, tokyoShortcutFrame } from '../../src/tokyo-shortcuts.ts';
import { tokyoShortcutMeshes } from '../../src/tokyo-shortcut-road.ts';
import { TOKYO_RAIL, TOKYO_TOWER, TOKYO_TRAIN } from '../../src/tokyo-layout.ts';
import { tokyoLayout } from '../../src/tokyo-clearance.ts';
import { tokyoUtilityCableRuns } from '../../src/tokyo-utility-cables.ts';
import { tokyoCrosswalkStripes } from '../../src/tokyo-street.ts';
import { createTokyoStreets } from '../../src/tokyo-streets.ts';
import { SCENERY_CHUNK_METRES } from '../../src/world-tour-scenery.js';

const { length, sections } = RACE_TRACKS.tokyo;
const step = 4;
const blenderAxes = ([x, y, z]) => [x, -z, y];
const blenderFrame = ({ point: { x, y, z }, right, forward, up }) =>
  [blenderAxes([x, y, z]), blenderAxes(right), blenderAxes(forward), blenderAxes(up)];
const frames = Array.from({ length: (length + 1656) / step + 1 }, (_, index) => {
  const station = index * step;
  return blenderFrame(trackFrame('tokyo', station, true));
});
const streets = { vertices: [], faces: [], colors: [] };
for (let from = 0; from < length + 660; from += SCENERY_CHUNK_METRES) {
  const chunk = createTokyoStreets(from, from + SCENERY_CHUNK_METRES, 'high');
  for (const { geometry } of chunk.children) {
    const first = streets.vertices.length;
    const { position, color } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      streets.vertices.push(blenderAxes([position.getX(i), position.getY(i), position.getZ(i)]));
      streets.colors.push([color.getX(i), color.getY(i), color.getZ(i), 1]);
    }
    for (let i = 0; i < geometry.index.count; i += 3) {
      streets.faces.push([first + geometry.index.getX(i), first + geometry.index.getX(i + 1), first + geometry.index.getX(i + 2)]);
    }
    geometry.dispose();
  }
}
// The game's flight corridor is a ground-frame overlay, not the A/B branch meshes.
const flightGuides = sections.filter(section => section.type === 'shortcut').map(({from,to,x,altitude}) => ({
  from,to,lane:x,altitude,points:Array.from({length:Math.ceil((to-from)/2)+1},(_,i)=>{
    const s=Math.min(to,from+i*2), {point,right,up}=trackFrame('tokyo',s,true);
    return blenderAxes([point.x+right[0]*x+up[0]*altitude,point.y+right[1]*x+up[1]*altitude,point.z+right[2]*x+up[2]*altitude]);
  }),
}));
process.stdout.write(JSON.stringify({ step, length, sections, frames, flightGuides, tower: TOKYO_TOWER, rail: TOKYO_RAIL, train: TOKYO_TRAIN, crosswalk: tokyoCrosswalkStripes(), shortcutViews: Object.fromEntries(TOKYO_SHORTCUTS.map(({ id, from, to }) =>
  [id, blenderFrame(tokyoDriverFrame(id, (from + to) / 2))])), shortcutFrames: Object.fromEntries(TOKYO_SHORTCUTS.map(branch =>
  [branch.id, Array.from({ length: 145 }, (_, i) => blenderFrame(tokyoShortcutFrame(branch, branch.from + (branch.to - branch.from) * i / 144)))])), placements: tokyoLayout().map(item => item.branch ? {
  ...item, frame: blenderFrame(tokyoDriverFrame(item.branch, item.at)),
} : item), shortcutMeshes: tokyoShortcutMeshes(), utilityCables: tokyoUtilityCableRuns().map(run => run.map(blenderAxes)), streets }));
