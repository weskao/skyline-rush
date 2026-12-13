import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrackPackWorker } from '../src/track-pack-worker.ts';

const base = 'https://example.test/skyline-rush/';
class TestWorkers extends EventTarget {
  controller = null;
  attempts = 0;
  failure = true;
  claim(scriptURL) {
    this.controller = { scriptURL };
    this.dispatchEvent(new Event('controllerchange'));
  }
  async register(url, options) {
    this.attempts++;
    assert.equal(url, base + 'track-asset-sw.js');
    assert.equal(options.scope, base);
    if (this.failure) throw new Error('Network hiccup');
    this.claim(url);
  }
}

async function withWorkers(workers, run) {
  const patches = { isSecureContext: true, caches: {}, navigator: { serviceWorker: workers } };
  const before = Object.entries(patches).map(([key, value]) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    return [key, descriptor];
  });
  try { await run(); }
  finally {
    for (const [key, descriptor] of before) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('recovers a failed registration on explicit retry without trusting an unrelated worker', async () => {
  const browser = new TestWorkers();
  browser.claim('https://example.test/another-app-sw.js');
  await withWorkers(browser, async () => {
    const states = [];
    const state = createTrackPackWorker(base, value => states.push(value));
    assert.equal(state.controller(), null);
    await state.ensure();
    assert.equal(state.state, 'error');
    browser.failure = false;
    await Promise.all([state.ensure(), state.ensure()]);
    assert.equal(state.state, 'ready');
    assert.equal(state.controller().scriptURL, base + 'track-asset-sw.js');
    assert.equal(browser.attempts, 2);
    assert.deepEqual(states, ['error', 'checking', 'ready']);
  });
});

test('late worker activation recovers without a reload or a second registration', async () => {
  const browser = new TestWorkers();
  await withWorkers(browser, async () => {
    const changes = [];
    const state = createTrackPackWorker(base, next => changes.push(next));
    await state.ensure();
    assert.equal(state.state, 'error');
    browser.claim(base + 'track-asset-sw.js');
    assert.equal(state.state, 'ready');
    await state.ensure();
    assert.equal(browser.attempts, 1);
    assert.deepEqual(changes, ['error', 'ready']);
  });
});

test('a browser with no service worker never pretends packs can be installed', async () => {
  await withWorkers(undefined, async () => {
    const state = createTrackPackWorker(base, () => assert.fail('no state change expected'));
    assert.equal(state.state, 'unavailable');
    await state.ensure();
    assert.equal(state.controller(), null);
  });
});
