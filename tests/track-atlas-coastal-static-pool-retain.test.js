import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/game.js';

test('finite Coastal reuses unchanged static GPU batches and resets on real lifecycle changes', () => {
  const world = createWorldTourScene(new Scene(), []);
  const pool = () => world.sceneryLayer.getObjectByName('World Tour shared draw batches');
  const move = (m, tier = 'high', id = 'coastal', endless = false) => {
    world.update(id, m, tier, RACE_TRACKS[id].sections, 32, tier !== 'high', endless, 12345, true);
    return pool();
  };
  try {
    const first = move(5279.9), old = [...first.children], oldSources = [...first.userData.sources];
    const disposed = new Map(old.map(o => [o, 0]));
    for (const o of old) o.addEventListener('dispose', () => disposed.set(o, disposed.get(o) + 1));
    const next = move(5280), kept = old.filter(o => next.children.includes(o));
    assert.equal(kept.length, 73);
    assert.equal(kept.reduce((n, o) => n + o.instanceMatrix.array.byteLength, 0), 59136);
    assert.ok(kept.every(o => o.parent === next && disposed.get(o) === 0));
    assert.ok(old.filter(o => !kept.includes(o)).every(o => o.parent === null && disposed.get(o) === 1));
    const live = new Set(next.userData.sources);
    assert.ok(oldSources.every(o => o.visible === !live.has(o)));
    assert.ok([...live].every(o => !o.visible));
    const reverse = move(5279.9);
    assert.equal(kept.filter(o => reverse.children.includes(o)).length, 73);
    const reset = (tier, id = 'coastal', endless = false) => {
      const r = pool(), sources = [...r.userData.sources], batches = [...r.children];
      let count = 0;
      for (const o of batches) o.addEventListener('dispose', () => count++);
      const z = move(5280, tier, id, endless);
      assert.equal(count, batches.length);
      assert.ok(sources.every(o => o.visible));
      assert.ok(batches.every(o => !z.children.includes(o)));
      return z.userData.retainedBuckets;
    };
    assert.equal(reset('low'), undefined);
    assert.ok(reset('high'));
    assert.equal(reset('high', 'coastal', true), undefined);
    assert.ok(reset('medium'));
    assert.equal(reset('medium', 'cosmic'), undefined);
    assert.ok(reset('medium'));
  } finally { world.dispose(); }
});
