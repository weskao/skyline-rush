import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createGateFacing } from '../src/ring-gate-facing.ts';
import { buildAlpineRockCut } from '../src/alpine-rock-cut.ts';

const frame = { right: [0, 0, -1], up: [0, 1, 0], forward: [-1, 0, 0] }; // right × up = −forward, a right-handed road frame

test('a ring gate faces its own road frame, cached per gate until it spins', () => {
  const facing = createGateFacing();
  let reads = 0;
  const worldFrame = () => { reads++; return frame; };
  const gate = { distance: 120 };
  const q = facing(gate, worldFrame);
  // The torus local Z (its normal) lies along the road tangent.
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  assert.ok(Math.abs(Math.abs(normal.x) - 1) < 1e-6, 'gate normal follows the road forward tangent');
  assert.equal(facing(gate, worldFrame), q, 'a static gate reuses its cached quaternion');
  assert.equal(reads, 1, 'a static gate reads its road frame once');
  const hoop = { distance: 200, spin: 1.2 };
  facing(hoop, worldFrame); facing(hoop, worldFrame);
  assert.equal(reads, 3, 'a spinning hoop re-bases on every draw');
});

test('the faceted Alpine rock cut keeps its named granite facets', () => {
  const add = (g, geo, colour, x, y, z) => { const m = new THREE.Mesh(); m.userData.geo = geo; m.position.set(x, y, z); g.add(m); return m; };
  const sphere = (g, colour, x, y, z, r, geo) => add(g, geo, colour, x, y, z);
  const box = (g, colour, x, y, z) => add(g, 'box', colour, x, y, z);
  const build = buildAlpineRockCut(add, sphere, box);
  const plain = new THREE.Group(), faceted = new THREE.Group();
  build(plain); build(faceted, true, 1.12);
  assert.deepEqual(plain.children.map(m => m.userData.geo), ['alpineOrb', 'alpineOrb', 'alpineOrb', 'box']);
  assert.deepEqual(faceted.children.slice(0, 3).map(m => m.name), Array(3).fill('Alpine granite facet'));
  assert.ok(faceted.children.slice(0, 3).every(m => m.userData.geo === 'alpineRock' && m.rotation.y !== 0));
});

test('effects and the scenery kit delegate to the split modules instead of keeping copies', () => {
  const effects = readFileSync(new URL('../src/effects.js', import.meta.url), 'utf8');
  const scenery = readFileSync(new URL('../src/world-tour-scenery.js', import.meta.url), 'utf8');
  assert.match(effects, /createGateFacing\(\)/);
  assert.doesNotMatch(effects, /gateFrames|gateBasis/);
  assert.match(scenery, /'rock-cut':buildAlpineRockCut\(/);
  assert.doesNotMatch(scenery, /Alpine granite facet/);
});
