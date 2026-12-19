import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { createSpeedReadoutUpdater, setHiddenIfChanged, setTextIfChanged } from '../src/hud-dom.ts';

const source = readFileSync(new URL('../src/race-hud.ts', import.meta.url), 'utf8');
function extract(start, end) {
  const from = source.indexOf(start), to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from);
  return stripTypeScriptTypes(source.slice(from, to));
}

// The beam's own animate/cancel timing is guarded in tests/start-lights-accent.test.js; this checks the HUD feeds it.
test('countdown hands the start-lights accent its step, visibility and calm mode across GO expiry, scenery wait and film', () => {
  const ui = { countdown: { hidden: true, dataset: {} } };
  let loading = false, film = false;
  const calls = [], number = {}, label = {};
  const options = { waitingForScenery: () => loading, countdownCovered: () => film, getGoUntil: () => 2, isAutoThrottle: () => false };
  const update = new Function('ui', 'countdownNumber', 'countdownLabel', 'options', 'setHudHidden', 'setHudText',
    'L', 'updateStartLightsAccent', extract('  function updateCountdown(', '  function updateStatus(') + '\nreturn updateCountdown;')(
    ui, number, label, options, setHiddenIfChanged, setTextIfChanged, { 'hud.go': 'GO' },
    (race, step, visible, calm) => calls.push([step, visible, calm]));
  const last = () => calls.at(-1);
  update(0, { phase: 'ready' }, false);
  assert.deepEqual(last(), ['GO', false, false]);
  update(0, { phase: 'countdown', countdown: 3 }, false);
  assert.deepEqual(last(), ['3', true, false]);
  update(.1, { phase: 'countdown', countdown: 2 }, false);
  assert.deepEqual(last(), ['2', true, false]);
  update(.2, { phase: 'countdown', countdown: 2 }, true);
  assert.deepEqual(last(), ['2', true, true]);
  update(1, { phase: 'racing' }, false);
  assert.deepEqual([last(), number.textContent], [['GO', true, false], 'GO']);
  update(3, { phase: 'racing' }, false);
  assert.deepEqual([last(), ui.countdown.hidden], [['GO', false, false], true]);
  loading = true;
  update(.1, { phase: 'countdown', countdown: 3 }, false);
  assert.deepEqual([last(), number.textContent, ui.countdown.hidden], [['loading', false, false], '', false]);
  loading = false; film = true;
  update(.2, { phase: 'countdown', countdown: 3 }, false);
  assert.deepEqual([last(), number.textContent, ui.countdown.hidden], [['loading', false, false], '', true]);
  film = false;
  update(.3, { phase: 'countdown', countdown: 3 }, false);
  assert.deepEqual([last(), number.textContent, ui.countdown.hidden], [['3', true, false], '3', false]);
});

test('BOOST state matches its charge caption and paused tunnel thrust is no longer active', () => {
  const update = new Function('race', 'car', 'nitroActive', 'flyHeld', 'tokyoCharge', 'boostStatus', 'L', 'setHudText', 'setHudAttr',
    extract('    const tunnelBoost = ', '    if (calm || race.phase'));
  const car = { fuel: 30, boosting: false, miniBoost: 0 };
  function state(phase, values = {}, nitro = false, flying = false) {
    const node = {};
    update({ phase, elapsed: 10 }, { ...car, ...values }, nitro, flying, false, node,
      new Proxy({}, { get: (_, key) => key }), setTextIfChanged, (n, key, value) => { n[key] = value; });
    return [node.textContent, node['data-state']];
  }
  assert.deepEqual(state('racing'), ['hud.boostCharging', 'charging']);
  assert.deepEqual(state('paused', { miniBoost: 1, boostTunnelEvent: { time: 9 } }), ['hud.boostCharging', 'charging']);
  assert.deepEqual(state('racing', { miniBoost: 1, boostTunnelEvent: { time: 9 } }), ['hud.boostCharging', 'charging']);
  assert.deepEqual(state('racing', { boosting: true }), ['hud.boostUsing', 'active']);
  assert.deepEqual(state('racing', {}, true), ['hud.boostCharging', 'charging']);
  assert.deepEqual(state('racing', { fuel: 0 }), ['hud.chargeEmpty', 'empty']);
  assert.deepEqual(state('racing', { fuel: 100 }), ['hud.boostReady', 'ready']);
  assert.deepEqual(state('racing', {}, false, true), ['hud.boostReady', 'ready']);
});

test('rank change cue resets on solo/rival field transitions and still animates real overtakes', () => {
  const ui = { speed: {}, position: { dataset: {} } };
  const arrow = { dataset: {}, hidden: true, setAttribute() {} };
  const motion = { count: 0, animate() { this.count++; }, cancel() { this.count = 0; } };
  const needle = { style: { transform: '' } };
  const update = new Function('ui', 'updateSpeedReadout', 'setHudText',
    'racePosition', 'positionChange', 'positionMotion', 'motionOptions', 'L', 'setHudHidden',
    'let positionRace, previousPosition = null, positionUntil = 0, positionRivals = -1;\n' +
    extract('  function updateSpeedAndPosition(', '  function updateProgress(') + '\nreturn updateSpeedAndPosition;')
    (ui, createSpeedReadoutUpdater(ui.speed, needle, 102), setTextIfChanged,
      race => race.position, arrow, motion, () => ({}), {}, setHiddenIfChanged);
  const race = { phase: 'racing', rivals: [1, 2, 3], position: 3 }, car = { speed: 30 };
  update(0, race, car, false);
  assert.equal(ui.speed.textContent, '108');
  assert.match(needle.style.transform, /^rotate\(.+deg\)$/);
  race.position = 2; update(.1, race, car, false);
  assert.equal(arrow.hidden, false);
  assert.equal(ui.position.dataset.direction, 'gained');
  assert.equal(motion.count, 2);
  race.rivals = []; race.position = 1; update(.2, race, car, false);
  assert.deepEqual([arrow.hidden, ui.position.textContent, motion.count, ui.position.dataset.direction], [true, '—', 0, undefined]);
  race.rivals = [1, 2, 3]; race.position = 3; update(.3, race, car, false);
  assert.deepEqual([arrow.hidden, ui.position.textContent, motion.count], [true, '03', 0]);
  race.position = 2; update(.4, race, car, false);
  assert.equal(arrow.hidden, false);
  assert.equal(motion.count, 2);
  race.rivals = [1, 2]; race.position = 1; update(.5, race, car, false);
  assert.deepEqual([arrow.hidden, motion.count], [true, 0]);
});
