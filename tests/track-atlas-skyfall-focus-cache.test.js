import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { SKYFALL_COURSE, getSkyfallEdgeLength } from '../src/courses/skyfall-archipelago.ts';

const STEP = 420, PREFIX = 'Skyfall streamed chunk ';
const chunks = env => env.group.children.flatMap(o => o.name.startsWith(PREFIX) ? [o.name.slice(PREFIX.length)] : o.name === 'road-runout' ? ['finish:runout'] : []);
const eligible = (id, i) => i >= 0 && i < Math.ceil(getSkyfallEdgeLength(id) / STEP);
function expected(foci) {
  const ordered = new Set();
  const add = (id, i) => { if (eligible(id, i)) ordered.add(`${id}:${i}`); };
  for (const { edgeId, localS: s } of foci) {
    const edge = SKYFALL_COURSE.edges.find(x => x.id === edgeId);
    if (!edge || !Number.isFinite(s)) continue;
    const length = getSkyfallEdgeLength(edgeId);
    const d = Math.min(length, Math.max(0, s));
    const i = Math.min(Math.ceil(length / STEP) - 1, Math.floor(d / STEP));
    for (const n of [i - 1, i, i + 1]) add(edgeId, n);
    if (d < STEP) for (const x of SKYFALL_COURSE.edges.filter(x => x.to === edge.from)) add(x.id, Math.ceil(getSkyfallEdgeLength(x.id) / STEP) - 1);
    if (length - d < STEP) {
      if (edge.to === SKYFALL_COURSE.finish) ordered.add('finish:runout');
      for (const x of SKYFALL_COURSE.edges.filter(x => x.from === edge.to)) add(x.id, 0);
    }
  }
  return [...ordered];
}
test('Skyfall skips rebuilding wanted chunk keys while eight foci move within their current streaming ranges', () => {
  const env = createSkyfallWorld(new THREE.Scene(), 'low');
  const foci = SKYFALL_COURSE.edges.slice(0, 8).map(e => ({ edgeId: e.id, localS: 42 }));
  try {
    env.setFocus(foci);
    const before = env.group.children.slice();
    const add = Set.prototype.add;
    let submissions = 0;
    Set.prototype.add = function(key) {
      if (typeof key === 'string' && /^(?:[a-z-]+:\d+|finish:runout)$/.test(key)) submissions++;
      return add.call(this, key);
    };
    try {
      for (let i = 0; i < 180; i++) {
        for (const f of foci) f.localS = 42 + i * .8;
        env.setFocus(foci);
      }
    } finally {
      Set.prototype.add = add;
    }
    assert.deepEqual(env.group.children, before);
    assert.equal(submissions, 0, 'unchanged visibility ranges should not rebuild the wanted set');
  } finally { env.dispose(); }
});

test('Skyfall keeps resident order and threshold-exact sets through splits, merges, reversals and empty input', () => {
  const env = createSkyfallWorld(new THREE.Scene(), 'low');
  let prior = expected([{ edgeId: 'approach', localS: 0 }]);
  const run = foci => {
    const want = expected(foci);
    prior = [...prior.filter(x => want.includes(x)), ...want.filter(x => !prior.includes(x))];
    env.setFocus(foci);
    assert.deepEqual(chunks(env), prior);
  };
  try {
    for (const e of SKYFALL_COURSE.edges) {
      const length = getSkyfallEdgeLength(e.id);
      const rival = { edgeId: 'first-unknown', localS: 40 };
      for (const localS of [-2, 0, 419.999, 420, 420.001, length - 420.001, length - 420, length - 419.999, length + 10, NaN]) {
        run([{ edgeId: e.id, localS }, rival]);
      }
    }
    run([{ edgeId: 'a-air', localS: 120 }, { edgeId: 'c-air', localS: 120 }]);
    run([{ edgeId: 'c-air', localS: 120 }, { edgeId: 'a-air', localS: 120 }]);
    run([]);
  } finally { env.dispose(); }
});
