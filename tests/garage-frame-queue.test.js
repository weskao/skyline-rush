import { test } from 'node:test';
import assert from 'node:assert/strict';
let createGarageFrameQueue;
try { ({ createGarageFrameQueue } = await import('../src/garage-frame-queue.ts')); }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error; }

function fixture(t) {
  assert.equal(typeof createGarageFrameQueue, 'function', 'Garage needs a cancellable two-frame inspection queue');
  const callbacks = new Map();
  let id = 0;
  const prior = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame];
  globalThis.requestAnimationFrame = callback => { callbacks.set(id, callback); return id++; };
  globalThis.cancelAnimationFrame = frame => { callbacks.delete(frame); };
  t.after(() => {
    for (const [i, key] of ['requestAnimationFrame', 'cancelAnimationFrame'].entries()) {
      if (prior[i] === undefined) delete globalThis[key]; else globalThis[key] = prior[i];
    }
  });
  const tick = () => { const pending = [...callbacks.values()]; callbacks.clear(); pending.forEach(callback => callback(0)); };
  return { queue: createGarageFrameQueue(), callbacks, tick };
}

test('inspection queues one pair of frames and releases the pending slot before its callback', t => {
  const f = fixture(t);
  let calls = 0;
  for (let i = 0; i < 20; i++) f.queue.schedule(() => { assert.equal(f.queue.pending(), false); calls++; });
  assert.equal(f.callbacks.size, 1);
  f.tick(); assert.equal(calls, 0); assert.equal(f.callbacks.size, 1);
  f.tick(); assert.equal(calls, 1); assert.equal(f.queue.pending(), false);
});

test('Garage close cancels either frame and stale callbacks cannot affect a reopened session', t => {
  const f = fixture(t);
  let oldCalls = 0, newCalls = 0;
  for (const firstFrame of [false, true]) {
    f.queue.schedule(() => { oldCalls++; });
    if (firstFrame) f.tick();
    const stale = [...f.callbacks.values()][0];
    f.queue.cancel();
    assert.equal(f.callbacks.size, 0);
    assert.equal(f.queue.pending(), false);
    f.queue.schedule(() => { newCalls++; });
    stale(0);
    assert.equal(f.callbacks.size, 1);
    f.tick(); f.tick();
  }
  assert.equal(oldCalls, 0);
  assert.equal(newCalls, 2);
});
