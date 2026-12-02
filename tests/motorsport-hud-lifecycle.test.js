import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { createAnimationGate, setHiddenIfChanged, setTextIfChanged } from '../src/hud-dom.ts';

const source = readFileSync(new URL('../src/race-hud.ts', import.meta.url), 'utf8');
function extract(start, end) {
  const from = source.indexOf(start), to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from);
  return stripTypeScriptTypes(source.slice(from, to));
}

test('countdown motion is owned, visible-only and cancelled by calm mode, GO expiry or scenery wait', () => {
  const ui = { countdown: { hidden: true, dataset: {} } };
  let starts = 0, cancels = 0, loading = false;
  const number = { animate() { starts++; return { cancel() { cancels++; } }; } };
  const label = {};
  const options = { waitingForScenery: () => loading, getGoUntil: () => 2, isAutoThrottle: () => false };
  const update = new Function('ui', 'countdownNumber', 'countdownLabel', 'options', 'setHudHidden', 'setHudText',
    'L', 'motionOptions', 'countdownMotion', extract('  function updateCountdown(', '  function updateStatus(') + '\nreturn updateCountdown;')(
    ui, number, label, options, setHiddenIfChanged, setTextIfChanged, { 'hud.go': 'GO' }, () => ({}), createAnimationGate(number));
  update(0, { phase: 'ready' }, false);
  assert.equal(starts, 0);
  update(0, { phase: 'countdown', countdown: 3 }, false);
  update(.1, { phase: 'countdown', countdown: 2 }, false);
  assert.deepEqual([starts, cancels], [2, 1]);
  update(.2, { phase: 'countdown', countdown: 2 }, true);
  assert.equal(cancels, 2);
  update(.3, { phase: 'countdown', countdown: 2 }, false);
  assert.equal(starts, 2);
  update(1, { phase: 'racing' }, false);
  assert.equal(number.textContent, 'GO');
  update(3, { phase: 'racing' }, false);
  assert.deepEqual([starts, cancels, ui.countdown.hidden], [3, 3, true]);
  update(0, { phase: 'countdown', countdown: 3 }, false);
  loading = true;
  update(.1, { phase: 'countdown', countdown: 3 }, false);
  assert.deepEqual([starts, cancels, number.textContent, ui.countdown.hidden], [4, 4, '', false]);
});

test('BOOST state matches its charge caption and paused tunnel thrust is no longer active', () => {
  const update = new Function('race', 'car', 'nitroActive', 'flying', 'boostStatus', 'L', 'setHudText', 'setHudAttr',
    extract('    const tunnelBoost = ', '    if (calm || race.phase'));
  const car = { fuel: 30, boosting: false, miniBoost: 0 };
  function state(phase, values = {}, nitro = false, flying = false) {
    const node = {};
    update({ phase, elapsed: 10 }, { ...car, ...values }, nitro, flying, node,
      new Proxy({}, { get: (_, key) => key }), setTextIfChanged, (n, key, value) => { n[key] = value; });
    return [node.textContent, node['data-state']];
  }
  assert.deepEqual(state('racing'), ['hud.recharging', 'charging']);
  assert.deepEqual(state('paused', { miniBoost: 1, boostTunnelEvent: { time: 9 } }), ['hud.recharging', 'charging']);
  assert.deepEqual(state('racing', { miniBoost: 1, boostTunnelEvent: { time: 9 } }), ['hud.hyperdrive', 'active']);
  assert.deepEqual(state('racing', { boosting: true }), ['hud.thrustActive', 'active']);
  assert.deepEqual(state('racing', {}, true), ['hud.thrustActive', 'active']);
  assert.deepEqual(state('racing', { fuel: 0 }), ['hud.chargeEmpty', 'empty']);
  assert.deepEqual(state('racing', { fuel: 100 }), ['hud.boostReady', 'ready']);
  assert.deepEqual(state('racing', {}, false, true), ['hud.boostReady', 'ready']);
});
