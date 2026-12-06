import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Integration guard: a valid route frame is useless if world.js never passes it to the renderer.
// Tokyo and other profiled roads used to fall back to an X-only derivative, losing the Z direction.
test('all framed roads supply their own route frame to collection-ring rendering', () => {
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(world, /framedEffects\.worldFrame\s*=\s*race\.course\s*\?\s*graphFrame\s*:\s*effectFrame\s*;/);
});
