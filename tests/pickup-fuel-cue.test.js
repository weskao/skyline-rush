import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPickupFuelCue } from '../src/pickup-fuel-cue.ts';
import { PICKUP_FUEL_CUE } from '../src/pickup-feedback.ts';

test('switching to reduced motion cancels a live pickup animation without replaying the same pickup', t => {
  let starts = 0, cancels = 0, moving = true;
  const gain = { hidden: true, textContent: '', setAttribute() {},
    animate() { starts++; return { cancel() { cancels++; } }; } };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => gain } });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'document', original); else delete globalThis.document; });
  const cue = createPickupFuelCue({ append() {} }, () => moving);
  const pickup = { tier: 'can', fuel: 10, time: 1 };
  cue.update(true, 1, pickup);
  assert.equal(starts, 1);
  moving = false;
  for (let i = 0; i < 100; i++) cue.update(true, 1, pickup);
  assert.equal(cancels, 1);
  assert.equal(gain.hidden, false);
  assert.equal(gain.textContent, '+10');
  moving = true;
  cue.update(true, 1, pickup);
  assert.equal(starts, 1);
  cue.update(false, 1, pickup);
  assert.equal(gain.hidden, true);
  cue.update(true, 1, pickup);
  assert.equal(starts, 1, 'resuming a race must not replay the pickup');
  const next = { tier: 'tank', fuel: 20, time: 2 };
  cue.update(true, 2, next);
  assert.equal(starts, 2);
  cue.update(true, 2 + PICKUP_FUEL_CUE + 0.01, next);
  assert.equal(cancels, 2);
  assert.equal(gain.hidden, true);
});
