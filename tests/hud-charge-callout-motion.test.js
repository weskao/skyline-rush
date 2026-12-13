import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAnimationGate } from '../src/hud-dom.ts';

const source = readFileSync(new URL('../src/race-hud.ts', import.meta.url), 'utf8');
function fixture(source) {
  let starts = 0, cancels = 0;
  const node = () => ({ hidden: true, textContent: '', dataset: {}, classList: { toggle() {} },
    setAttribute(name, value) { this[name] = value; }, replaceChildren() {},
    animate() { starts++; return { cancel() { cancels++; } }; } });
  const boostStatus = node(), eventCallout = node(), calloutReports = [node(), node(), node()];
  const boostMotion = createAnimationGate(boostStatus), calloutMotion = createAnimationGate(eventCallout);
  const visual = { enabled: true, comfortable: false, aeroMode: 'drag', haptics: false, speedLines: 0.4 };
  let current = null;
  const callouts = { update: () => current };
  const document = { body: node(), createElement: node, createTextNode: text => text };
  const L = new Proxy({}, { get: (_, key) => key });
  const setHudText = (el, value) => { el.textContent = value; };
  const setHudAttr = (el, name, value) => el.setAttribute(name, value);
  const setHudHidden = (el, value) => { el.hidden = value; };
  const feedbackPlacement = { refresh() {} }, getVisual = () => visual;
  const reducedMotion = { matches: false }, touchPreference = { matches: false };
  const relabelAirflow = () => {}, flightFx = () => {}, haptic = () => {}, PICKUP_HAPTIC_MS = {};
  const body = source.slice(source.indexOf('  function updateCallout('), source.indexOf('  function updateTouchButtons('))
    .replace(/function updateCallout\([^\n]+\): void/, 'function updateCallout(race, impactAge, calm)')
    .replace(/function updateBoostAndFeedback\([^\n]+\): void/, 'function updateBoostAndFeedback(now, race, car, nitroActive, flyHeld, calm)')
    .replaceAll(']!', ']');
  const create = new Function('boostStatus', 'eventCallout', 'calloutReports', 'boostMotion', 'calloutMotion', 'callouts',
    'document', 'L', 'setHudText', 'setHudAttr', 'setHudHidden', 'feedbackPlacement', 'getVisual', 'reducedMotion', 'touchPreference',
    'relabelAirflow', 'flightFx', 'haptic', 'PICKUP_HAPTIC_MS', `
      let shownCallout = null, previousBoost = false, previousManualBoost = false, feedbackCar, lastImpact, lastNitroTime, lastPickup, lastDriftPayout, lastTrickPayout;
      let flowKey, floorKey, jetKey;
      ${body}
      return { updateCallout, updateBoostAndFeedback };
    `);
  const update = create(boostStatus, eventCallout, calloutReports, boostMotion, calloutMotion, callouts, document, L,
    setHudText, setHudAttr, setHudHidden, feedbackPlacement, getVisual, reducedMotion, touchPreference,
    relabelAirflow, flightFx, haptic, PICKUP_HAPTIC_MS);
  return { ...update, visual, boostStatus, eventCallout, calloutReports,
    cue: value => { current = value; }, counts: () => [starts, cancels] };
}
test('boost HUD replaces rapid ignition animation and releases it at pause', () => {
  const f = fixture(source), race = { phase: 'racing', elapsed: 1 }, car = { fuel: 50, boosting: true, steering: 0 };
  const tick = (calm = false) => f.updateBoostAndFeedback(1, race, car, false, false, calm);
  tick();
  car.boosting = false; tick(); car.boosting = true; tick();
  assert.deepEqual(f.counts(), [2, 1]);
  race.phase = 'paused'; tick();
  for (let i = 0; i < 100; i++) tick();
  assert.deepEqual(f.counts(), [2, 2]);
  race.phase = 'racing'; tick(true);
  assert.deepEqual(f.counts(), [2, 2]);
  assert.equal(f.boostStatus['data-state'], 'active');
});
test('new callouts remain readable without starting motion when effects are disabled', () => {
  const f = fixture(source), race = { phase: 'racing' };
  f.visual.enabled = false;
  f.cue({ kind: 'near', title: 'Close pass', detail: '+10' });
  f.updateCallout(race, 2, true);
  assert.deepEqual(f.counts(), [0, 0]);
  assert.equal(f.eventCallout.hidden, false);
  assert.equal(f.calloutReports[1].hidden, false);
  f.visual.enabled = true;
  f.cue({ kind: 'perfect', title: 'Perfect', detail: '+20' });
  f.updateCallout(race, 2, false);
  assert.deepEqual(f.counts(), [1, 0]);
  f.updateCallout(race, 2, true);
  f.updateCallout(race, 2, false);
  assert.deepEqual(f.counts(), [1, 1]);
});

test('nitro and tunnel thrust do not ignite the BOOST meter when the driver is not boosting', () => {
  const f = fixture(source), race = { phase: 'racing', elapsed: 1, trackId: 'tokyo' };
  const car = { fuel: 50, altitude: 0, boosting: false, steering: 0, miniBoost: 1, boostTunnelEvent: { time: 0 } };
  f.updateBoostAndFeedback(1, race, car, true, false, false);
  assert.equal(f.boostStatus['data-state'], 'charging');
  assert.equal(f.boostStatus.textContent, 'hud.boostCharging');
  assert.deepEqual(f.counts(), [0, 0]);
  car.braking = true;
  f.updateBoostAndFeedback(1, race, car, true, false, false);
  assert.equal(f.boostStatus['data-state'], 'standby');
});
