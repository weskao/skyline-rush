import assert from 'node:assert/strict';
import test from 'node:test';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('the Low Tokyo fallback terrain shares a single centreline frame per bank row', () => {
  const kit = createSceneryKit(), { sin, cos } = Math;
  trackFrame('tokyo', 600, true); // Route integration is a separate one-time cache.
  let calls = 0;
  try {
    Math.sin = x => { calls++; return sin(x); };
    Math.cos = x => { calls++; return cos(x); };
    const terrain = kit.terrain('tokyo', 5, true, false, null, true);
    assert.ok(terrain.children.length > 0);
    assert.ok(calls <= 84, `ground strip used ${calls} trig calls (was 168 with duplicate centreline queries)`);
    terrain.traverse(node => { if (node.userData.ownGeometry) node.geometry.dispose(); });
  } finally {
    Math.sin = sin; Math.cos = cos;
    kit.dispose();
  }
});
