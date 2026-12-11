import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Integration guard: a valid route frame is useless if world.js never passes it to the renderer.
// Tokyo and other profiled roads used to fall back to an X-only derivative, losing the Z direction.
test('all framed roads supply their own route frame to collection-ring rendering', () => {
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(world, /framedEffects\.worldFrame\s*=\s*race\.course\s*\?\s*graphFrame\s*:\s*effectFrame\s*;/);
});

// Keep the ordinary route and special graph/span selection tied to the same placement path.
test('Frostbite ring frames select the same span corridor as world placement', () => {
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  const paths = readFileSync(new URL('../src/track-paths.ts', import.meta.url), 'utf8');
  assert.match(world, /const effectFrame = \(s, item\) => trackFrame\(trackId, s, trackId === FROSTBITE_ID && !!item && frostbiteObjectSpan\(s, item\.x, item\.altitude\)\)/);
  assert.match(paths, /const span = trackId === FROSTBITE_ID && frostbiteObjectSpan\(distance, lateral, altitude\)/);
  // Skyfall's visual wrapper falls back to courseItemFrame on every other graph course.
  assert.match(world, /graphFrame = \(s, item\) => courseItemVisualFrame\(lastRace\.course, item\)/);
});
