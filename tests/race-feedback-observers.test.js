import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observeRaceFeedbackLayout } from '../src/race-feedback-placement.ts';

test('race feedback only observes layout during non-Home phases and reuses its observers', t => {
  const body = { dataset: { phase: 'ready' } }, touch = {}, countdown = {}, airflow = {}, blocks = [{}, {}], controls = [{}, {}, {}];
  const listeners = new Map(), mutations = [], resizes = [];
  const observer = list => class {
    constructor(callback) { this.callback = callback; this.targets = new Set(); list.push(this); }
    observe(node) { this.targets.add(node); }
    disconnect() { this.targets.clear(); }
  };
  const globals = {
    document: { body, getElementById: id => ({ 'touch-controls': touch, countdown, 'airflow-hud': airflow })[id] },
    window: {
      addEventListener: (name, fn) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
      removeEventListener: (name, fn) => listeners.get(name)?.delete(fn),
    },
    MutationObserver: observer(mutations), ResizeObserver: observer(resizes),
  };
  const original = new Map();
  for (const [name, value] of Object.entries(globals)) {
    original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  t.after(() => { for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
  } });
  let refreshes = 0;
  observeRaceFeedbackLayout(() => refreshes++, blocks, controls);
  const count = list => list.reduce((sum, o) => sum + o.targets.size, 0);
  const live = () => [...listeners.values()].reduce((sum, fns) => sum + fns.size, 0);
  assert.equal(live(), 0, 'Home has no race resize listeners');
  assert.equal(count(mutations), 1, 'only the phase watcher remains');
  assert.equal(count(resizes), 0);
  const change = phase => { body.dataset.phase = phase; for (const o of mutations) if (o.targets.has(body)) o.callback(); };
  for (let i = 0; i < 20; i++) {
    change('countdown');
    assert.equal(live(), 2);
    assert.equal(count(mutations), 8);
    assert.ok(mutations.some(observer => observer.targets.has(airflow)), 'the Airflow state triggers a new obstacle measurement');
    assert.equal(count(resizes), 2);
    change('racing'); change('paused'); change('finished');
    assert.equal(live(), 2);
    change('ready');
    assert.equal(live(), 0);
    assert.equal(count(mutations), 1);
    assert.equal(count(resizes), 0);
  }
  assert.equal(mutations.length, 2);
  assert.equal(resizes.length, 1);
  assert.ok(refreshes > 0);
});
