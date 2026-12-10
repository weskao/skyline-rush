import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { createTrackPackWorker } from '../src/track-pack-worker.ts';
import { setAttributeIfChanged, setTextIfChanged } from '../src/hud-dom.ts';

const raw = readFileSync(new URL('../src/track-pack-ui.ts', import.meta.url), 'utf8');
function source(start, end) {
  const a = raw.indexOf(start);
  const b = raw.slice(a).search(end);
  assert.ok(a >= 0 && b > 0, 'the confirmation footer fixture still encloses paintSelection');
  return stripTypeScriptTypes(raw.slice(a, a + b));
}

test('track worker shares a registration, handles timeout, and recovers only with its own controller', async (t) => {
  const base = 'https://example.test/game/';
  const script = base + 'track-asset-sw.js';
  let controller = { scriptURL: 'https://example.test/other-sw.js' };
  let registrations = 0, timerId = 0;
  const listeners = new Set(), timeouts = new Map(), states = [];
  const workers = {
    get controller() { return controller; },
    async register(url, options) {
      assert.equal(url, script);
      assert.deepEqual(options, { scope: base });
      registrations++;
    },
    addEventListener(_, fn) { listeners.add(fn); },
    removeEventListener(_, fn) { listeners.delete(fn); },
  };
  const fixtures = Object.fromEntries(['isSecureContext', 'caches', 'navigator'].map(
    key => [key, Object.getOwnPropertyDescriptor(globalThis, key)],
  ));
  t.after(() => {
    for (const [key, descriptor] of Object.entries(fixtures)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  Object.defineProperties(globalThis, {
    isSecureContext: { value: true, configurable: true },
    caches: { value: {}, configurable: true },
    navigator: { value: { serviceWorker: workers }, configurable: true },
  });
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'setTimeout', fn => { timeouts.set(++timerId, fn); return timerId; });
  t.mock.method(globalThis, 'clearTimeout', id => timeouts.delete(id));

  const api = createTrackPackWorker(base, state => states.push(state));
  assert.equal(api.controller(), null, 'a foreign worker does not provide offline packs');
  const first = api.ensure();
  assert.equal(first, api.ensure());
  assert.equal(registrations, 1);
  assert.equal(listeners.size, 2, 'persistent activation observer and temporary registration observer');
  for (const timeout of [...timeouts.values()]) timeout();
  await first;
  assert.equal(api.state, 'error');
  assert.equal(listeners.size, 1);
  assert.equal(timeouts.size, 0);

  const retry = api.ensure();
  assert.equal(registrations, 2);
  controller = { scriptURL: script };
  for (const fn of [...listeners]) fn();
  await retry;
  assert.equal(api.controller(), controller);
  assert.deepEqual(states, ['error', 'checking', 'ready']);
  await api.ensure();
  assert.equal(registrations, 2);
  assert.equal(listeners.size, 1);
  assert.equal(timeouts.size, 0);
});

test('track confirmation footer skips unchanged writes and preserves progress, locale and ready state', () => {
  let writes = 0, locale = 'en', status = 'downloading', locked = true, progress = { done: 2, total: 5 };
  const pack = { signature: 'p', version: '1', tier: 'low' };
  function node(attrs = {}) {
    const a = new Map(Object.entries(attrs));
    let text = '', disabled = false;
    return {
      dataset: new Proxy({}, { set(o, k, v) { writes++; o[k] = v; return true; } }),
      getAttribute: k => a.get(k) ?? null, hasAttribute: k => a.has(k),
      setAttribute(k, v) { writes++; a.set(k, v); },
      removeAttribute(k) { writes++; a.delete(k); },
      get textContent() { return text; }, set textContent(v) { writes++; text = v; },
      get disabled() { return disabled; }, set disabled(v) { writes++; disabled = v; },
    };
  }
  const confirm = node(), label = node({ 'data-i18n': 'track.select' }), version = node(), summary = node();
  const chooser = { hasAttribute: name => name === 'data-selection-downloading' && locked };
  const paint = new Function('confirm', 'actionLabel', 'version', 'packFor', 'stateFor', 'busy', 'trackConfirmView',
    'batch', 't', 'formatNumber', 'setAttributeIfChanged', 'setTextIfChanged', 'chooser', 'summary',
    "let selectedId='coast', selectedSize=null;\n" +
    source('  function paintSelection()', /^  (?:async )?function refreshSelectedSize\(/m) + '\nreturn paintSelection;')
    (confirm, label, version, () => pack, () => status, { get: () => ({ progress }) },
      (state, _preview, percent) => ({ state, key: state + ' ' + percent, busy: state === 'downloading', disabled: state === 'downloading' }),
      null, key => locale + ':' + key, String, setAttributeIfChanged, setTextIfChanged, chooser, summary);
  paint();
  assert.equal(summary.textContent, 'en:track.selectTransferWait');
  writes = 0;
  for (let i = 0; i < 100; i++) paint();
  assert.equal(writes, 0);
  progress = { done: 3, total: 5 }; paint();
  assert.equal(label.textContent, 'en:downloading 60');
  locale = 'zh'; paint();
  assert.equal(label.textContent, 'zh:downloading 60');
  assert.equal(summary.textContent, 'zh:track.selectTransferWait');
  locked = false;
  status = 'ready'; paint();
  assert.equal(confirm.disabled, false);
  assert.equal(confirm.hasAttribute('aria-busy'), false);
  assert.equal(confirm.dataset.confirmState, 'ready');
});
