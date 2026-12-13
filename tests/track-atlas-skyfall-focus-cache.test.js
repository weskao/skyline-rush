import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';
import { SKYFALL_COURSE, getSkyfallEdgeLength } from '../src/courses/skyfall-archipelago.ts';

const STEP = 420, PREFIX = 'Skyfall streamed chunk ';
const chunks = env => env.group.children.flatMap(o => o.name.startsWith(PREFIX) ? [o.name.slice(PREFIX.length)] : o.name === 'road-runout' ? ['finish:runout'] : []);
const eligible = (id, i) => i >= 0 && i < Math.ceil(getSkyfallEdgeLength(id) / STEP);
function expected(foci, resident = []) {
  const ordered = new Set();
  const add = (id, i) => { if (eligible(id, i)) ordered.add(`${id}:${i}`); };
  for (const { edgeId, localS: s } of foci) {
    const edge = SKYFALL_COURSE.edges.find(x => x.id === edgeId);
    if (!edge || !Number.isFinite(s)) continue;
    const length = getSkyfallEdgeLength(edgeId);
    const d = Math.min(length, Math.max(0, s));
    const i = Math.min(Math.ceil(length / STEP) - 1, Math.floor(d / STEP));
    // Two chunks ahead keep the chase camera's approach on continuous road.
    for (const n of [i - 1, i, i + 1, i + 2]) add(edgeId, n);
    for (const key of resident) {
      const [id, raw] = key.split(':');
      if (id !== edgeId) continue;
      const n = Number(raw);
      if (d >= (n - 2) * STEP - 45 && d <= (n + 2) * STEP + 45) add(edgeId, n);
    }
    for (const twin of SKYFALL_COURSE.edges.filter(twin => twin.id !== edgeId && twin.from === edge.from && twin.to === edge.to)) {
      const last = Math.ceil(getSkyfallEdgeLength(twin.id) / STEP) - 1;
      if (d < STEP) { add(twin.id, 0); add(twin.id, 1); }
      if (length - d < STEP) { add(twin.id, last); add(twin.id, last - 1); }
    }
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
    const want = expected(foci, prior);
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
    const spill = SKYFALL_COURSE.edges.find(e => getSkyfallEdgeLength(e.id) > 5 * STEP);
    assert.ok(spill, 'fixture needs a route long enough to retain an otherwise unwarranted chunk');
    // Retention drops inside a chunk, not only when crossing its boundary.
    for (const d of [0, 2 * STEP, 2 * STEP + 44.999, 2 * STEP + 45, 2 * STEP + 45.001, 2 * STEP + 44.999,
      STEP, 375.001, 375, 374.999, 375.001]) run([{ edgeId: spill.id, localS: d }]);
    run([{ edgeId: 'a-air', localS: 120 }, { edgeId: 'c-air', localS: 120 }]);
    run([{ edgeId: 'c-air', localS: 120 }, { edgeId: 'a-air', localS: 120 }]);
    run([]);
  } finally { env.dispose(); }
});
