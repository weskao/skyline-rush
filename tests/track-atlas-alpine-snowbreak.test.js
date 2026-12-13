import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Raycaster, Vector3 } from 'three';
import { batchStaticChunk } from '../src/world-tour-batching.ts';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { createSceneryKit, isSolidProp, propParts, terrainHeight } from '../src/world-tour-scenery.js';

test('Alpine slope snowbreaks replace a roadside slot at every quality and protect the 6.06 km vista', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const items = Array.from({ length: 84 }, (_, chunk) => detailPlan('alpine', chunk, tier)).flat();
    const fences = items.filter(item => item.kind === 'snowbreak');
    assert.ok(fences.length >= 14);
    assert.ok(fences.some(item => item.distance < 6260 && item.side === 1));
    assert.ok(fences.some(item => item.distance > 6260 && item.side === -1));
    assert.ok(new Set(fences.map(x => x.offset)).size >= 2);
    for (const item of fences) {
      assert.ok(item.distance >= 5800 && item.distance <= 7880);
      assert.ok(item.side === (item.distance < 6260 ? 1 : -1));
      assert.ok(!isSolidProp(item));
    }
  }
  assert.equal(roadObstacles('alpine').length, 0);
});

test('snowbreak slats and buried supports reuse one opaque box batch above the slope', () => {
  const kit = createSceneryKit();
  try {
    const group = kit.build('alpine', 'snowbreak');
    const boxes = propParts('snowbreak');
    assert.equal(new Set(group.children.map(x => x.geometry)).size, 1);
    assert.equal(new Set(group.children.map(x => x.material)).size, 1);
    assert.ok(group.children.every(x => !x.material.transparent));
    assert.ok(boxes.some(b => b.min.y < -.8));
    assert.ok(boxes.some(b => b.max.y > 2.5 && b.max.z - b.min.z >= 14));
    assert.ok(Math.max(...boxes.map(b => Math.max(Math.abs(b.min.x), Math.abs(b.max.x)))) < 2);
    for (const [d,side,offset] of [[5910,1,20], [6760,-1,31]]) {
      kit.place(group, 'alpine', d, side*offset, terrainHeight('alpine',d,side,offset));
      assert.ok(group.position.toArray().every(Number.isFinite));
    }
  } finally { kit.dispose(); }
});

test('the actual snowbreak posts cross the rendered terrain at both terrain resolutions', () => {
  const kit = createSceneryKit();
  try {
    for (const low of [false,true]) for (let c = 48; c <= 65; ++c) {
      const i = detailPlan('alpine', c, low).find(x => x.kind === 'snowbreak');
      if (!i) continue;
      const g = kit.build('alpine', i.kind, i.size);
      kit.place(g, 'alpine', i.distance, i.side*i.offset, terrainHeight('alpine',i.distance,i.side,i.offset));
      g.updateMatrixWorld(true);
      const terrain = kit.terrain('alpine',c,low);
      terrain.updateMatrixWorld(true);
      for (const z of [-8,0,8]) {
        const top = g.localToWorld(new Vector3(0,3.2,z));
        const bottom = g.localToWorld(new Vector3(0,-1.3,z));
        const contact = new Raycaster(top,bottom.clone().sub(top).normalize(),0,top.distanceTo(bottom))
          .intersectObject(terrain)[0];
        assert.ok(contact && contact.distance > .55, 'buried stake with visible upper rails at '+i.distance);
      }
      terrain.traverse(m => m.geometry?.dispose());
      const batch = new Group();
      batch.add(g);
      const stats = batchStaticChunk(batch);
      assert.deepEqual([stats.sourceMeshes, stats.drawBatches], [11,1]);
    }
  } finally { kit.dispose(); }
});
