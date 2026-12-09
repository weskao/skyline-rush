import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Raycaster, Scene, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { TOKYO_MARKING_CELLS, tokyoRoadMarkingPlan } from '../src/tokyo-road-marking-plan.ts';
import { tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { trackFrame, trackPoint } from '../src/track-paths.ts';
import { vfxSettings } from '../src/vfx-settings.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';

test('Tokyo direction rows stream on the actual deck at every selectable quality, including Ultra', async t => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  t.after(() => tour.dispose());
  const kit = await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)));
  tour.detailedLook.attachKit(kit.scene);
  const arrows = tokyoRoadMarkingPlan(0, 10_400).filter(mark =>
    ['straight', 'merge', 'turnLeft', 'turnRight'].includes(mark.cell));
  assert.equal(arrows.length, 34);
  const ray = new Raycaster(undefined, undefined, 0, 2);
  for (const tier of ['low', 'medium', 'high', 'ultra']) {
    const { quality } = vfxSettings({ quality: tier });
    tour.detailedLook.show(quality !== 'low');
    let count = 0;
    for (const at of [...new Set(arrows.map(mark => mark.at))].sort((a, b) => a - b)) {
      const origin = at - 20;
      tour.update('tokyo', origin, quality, RACE_TRACKS.tokyo.sections, 0, true, false, 0, true);
      scene.updateMatrixWorld(true);
      const meshes = [];
      scene.traverseVisible(object => { if (object.isMesh && object.name === 'Tokyo road markings') meshes.push(object); });
      for (const mark of arrows.filter(mark => mark.at === at)) {
        const f = mark.branch ? tokyoShortcutFrame(mark.branch, at) : trackFrame('tokyo', at, true);
        const current = trackPoint('tokyo', origin, false);
        const up = new Vector3(...f.up);
        const point = new Vector3(f.point.x - current.x, f.point.y - current.y, f.point.z - current.z)
          .addScaledVector(new Vector3(...f.right), mark.lateral);
        ray.set(point.addScaledVector(up, 1), up.negate());
        const slot = TOKYO_MARKING_CELLS.indexOf(mark.cell === 'turnRight' ? 'turnLeft' : mark.cell);
        const hit = ray.intersectObjects(meshes).find(h => h.uv && Math.floor(h.uv.x * 4) === slot % 4 &&
          Math.floor((1 - h.uv.y) * 5) === Math.floor(slot / 4) && Math.abs(h.distance - 1) < .15);
        const expected = quality !== 'low' || mark.area !== 'side-street';
        assert.equal(!!hit, expected, `${tier} ${mark.area} ${mark.cell} at ${at}/${mark.lateral}`);
        if (hit) count++;
      }
    }
    assert.equal(count, quality === 'low' ? 32 : 34);
  }
});
