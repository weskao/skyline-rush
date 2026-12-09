import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModePanels } from '../src/race-hud-modes.ts';

function fixture(t, tutorial = false) {
  const nodes = new Map(), writes = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const document = { getElementById(id) {
    if (!nodes.has(id)) {
      const attributes = {};
      nodes.set(id, { hidden: false, textContent: '',
        dataset: new Proxy(attributes, { set(target, key, value) {
          writes.push([id, key, value]); target[key] = value; return true;
        } }),
        getAttribute(name) { return attributes[name.slice(5)] ?? null; },
        setAttribute(name, value) { writes.push([id, name.slice(5), value]); attributes[name.slice(5)] = value; },
      });
    }
    return nodes.get(id);
  } };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'document', original); else delete globalThis.document; });
  const panels = createModePanels({ updateItem() {}, getSprintSeries: () => null, getCup: () => null, getStunt: () => null, isTutorialActive: () => tutorial });
  return { nodes, writes, update: panels.update };
}
const base = () => ({ phase: 'racing', mode: 'time', config: { clean: true }, player: { collisions: 0, distance: 0 },
  hazards: [], rivals: [], elapsed: 0, circuit: null, elimination: null, checkpoint: null, practice: null });

test('mode HUD attributes write only on state change and urgent transitions still publish', t => {
  const f = fixture(t), race = base();
  race.elimination = { nextAt: 10 };
  race.checkpoint = { gates: [], timeLeft: 15, passed: 0, perfect: 0 };
  f.update(race);
  assert.equal(f.writes.length, 3);
  for (let i = 0; i < 100; i++) f.update(race);
  assert.equal(f.writes.length, 3, 'same-value dataset writes invalidate styles and observers');
  race.player.collisions = 1; race.elapsed = 8; race.checkpoint.timeLeft = 5;
  f.update(race);
  assert.equal(f.writes.length, 6);
  assert.deepEqual(f.writes.slice(-3).map(write => write[2]), ['true', 'true', 'true']);
});

test('ready and tutorial-hidden mode panels avoid hazard scans and telemetry formatting', t => {
  const f = fixture(t, true), race = base();
  race.phase = 'ready';
  let scans = 0, reads = 0;
  race.hazards = [{ distance: 100 }];
  race.hazards.find = () => { scans++; return undefined; };
  race.checkpoint = { gates: [], timeLeft: 15, passed: 0, perfect: 0 };
  race.checkpoint.gates.find = () => { scans++; return undefined; };
  race.practice = { get travelled() { reads++; return 0; }, maxSpeed: 0, airTime: 0, nearMisses: 0, tricks: 0 };
  f.update(race);
  assert.equal(f.nodes.get('hazard-warning').hidden, true);
  assert.equal(f.nodes.get('checkpoint-hud').hidden, true);
  assert.equal(f.nodes.get('practice-hud').hidden, true);
  assert.equal(scans, 0);
  assert.equal(reads, 0);
});
