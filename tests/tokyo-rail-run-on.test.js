import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { PROP_REACH, isSolidProp, propParts, sceneryPlan } from '../src/world-tour-scenery.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';

// The streamed rail lines Medium and High draw with the kit: a cross-street train or viaduct that reaches into the road.
const lines = [];
for (let chunk = 0; chunk * 120 <= RACE_TRACKS.tokyo.length; chunk++)
  for (const item of sceneryPlan('tokyo', chunk))
    if ((item.kind === 'train' || item.kind === 'rail-viaduct') && isSolidProp(item)) lines.push(item);

// Lateral extent of every mesh of a placed roadside model, metres from the centre line (+ right).
function spans(model, item) {
  model.updateMatrixWorld(true);
  const out = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const box = new Box3().setFromObject(mesh);
    out.push([item.side * item.offset + box.min.x, item.side * item.offset + box.max.x]);
  });
  return out;
}

test('every Tokyo rail line that meets the road runs on off both sides of it, never solid where it is not', async () => {
  assert.ok(lines.length >= 10, `${lines.length} rail lines`);
  const layer = createTokyoScenery();
  layer.attach((await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene);
  layer.show(true);
  try {
    for (const quality of ['medium', 'high']) for (const item of lines) {
      const at = `${item.kind} ${item.distance.toFixed(1)} m side ${item.side} (${quality})`;
      const parts = propParts(item.kind);
      const meshes = spans(layer.roadside(item.kind, item.size, quality, parts, item.side, item.offset), item);
      // Within sight of the road: rail geometry starts within 30 m past the road's solid reach, on each side.
      for (const side of [-1, 1])
        assert.ok(meshes.some(([min, max]) => side * (side > 0 ? min : max) >= PROP_REACH - 1e-6
          && side * (side > 0 ? min : max) < PROP_REACH + 30), `${at}: no rail on the ${side < 0 ? 'left' : 'right'}`);
      // Collision is unchanged: anything drawn within the road's reach lies inside the prop's solid envelope.
      const lo = item.side * item.offset + Math.min(...parts.map(b => b.min.x)) * item.size;
      const hi = item.side * item.offset + Math.max(...parts.map(b => b.max.x)) * item.size;
      for (const [min, max] of meshes) if (max > -PROP_REACH + 1e-6 && min < PROP_REACH - 1e-6)
        assert.ok(min >= lo - .01 && max <= hi + .01, `${at}: drawn at ${min.toFixed(1)}..${max.toFixed(1)} m outside its solid envelope`);
    }
  } finally {
    layer.detach();
  }
});
