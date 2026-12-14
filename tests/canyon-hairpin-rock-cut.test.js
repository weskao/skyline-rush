import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene } from 'three';
import { canyonCliffAt, createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { canyonHairpinInnerWall } from '../src/canyon-hairpin-rock-cut.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { atlasPlans } from '../src/track-atlas-placement.ts';

test('Canyon right cut closes the stock wall gaps and leaves the warning board in front of it', () => {
  const sign = atlasPlans('canyon')[2][0];
  assert.deepEqual([sign.metres, sign.lateral, sign.side], [5285, 29, 1]);
  const layout = bay => canyonCliffAt(bay, 1);
  for (const bay of [70, 71]) {
    const stock = layout(bay), cut = canyonHairpinInnerWall(stock.metres, 1, true, stock);
    assert.ok(cut.lane - cut.width * .6 > sign.lateral, 'leave a setback around the actual sign');
  }
  const stock = layout(75), cut = canyonHairpinInnerWall(stock.metres, 1, true, stock);
  assert.ok(cut.lane < 30 && cut.length > 100);
  assert.strictEqual(canyonHairpinInnerWall(stock.metres, 1, false, stock), stock);
  assert.strictEqual(canyonHairpinInnerWall(stock.metres, -1, true, stock), stock);
  for (const bay of [67, 87]) {
    const offsite = layout(bay);
    assert.strictEqual(canyonHairpinInnerWall(offsite.metres, 1, true, offsite), offsite);
  }
});

test('Canyon updates the single existing cliff batch on a same-sector quality toggle', () => {
  const scene = new Scene(), cliffs = createCanyonEscarpment(scene), road = classicRoadRoute('canyon');
  const distance = 5631;
  const slots = [0,1], matrix = new Matrix4();
  cliffs.update(road, distance, 'high', 'low');
  const mesh = scene.getObjectByName('Canyon layered sandstone escarpment');
  const before = slots.map(i => { mesh.getMatrixAt(i, matrix); return matrix.elements.slice(); });
  cliffs.update(road, distance, 'high', 'high');
  const after = slots.map(i => { mesh.getMatrixAt(i, matrix); return matrix.elements.slice(); });
  assert.deepEqual(after[0], before[0], 'left side is untouched');
  assert.notDeepEqual(after[1], before[1], 'same-sector switch updates the right wall');
  assert.equal(mesh.geometry.index.count / 3, 80);
  assert.equal(mesh.count, 40);
  assert.equal(scene.children.length, 1);
  cliffs.update(road, distance, 'high', 'low');
  mesh.getMatrixAt(1, matrix);
  assert.deepEqual(matrix.elements, before[1]);
  cliffs.dispose();
});
