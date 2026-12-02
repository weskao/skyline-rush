import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { setAttributeIfChanged, setTextIfChanged } from '../src/hud-dom.ts';

const raw = readFileSync(new URL('../src/track-pack-ui.ts', import.meta.url), 'utf8');
function source(start, end) {
  const a = raw.indexOf(start), b = raw.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return stripTypeScriptTypes(raw.slice(a, b));
}

test('track worker initialization shares concurrent requests, settles timeout and retries after recovery', async () => {
  let registered = 0, controller = null, timerId = 0;
  const listeners = new Set(), timeouts = new Map();
  const worker = {
    get controller() { return controller; },
    register: async () => { registered++; },
    ready: Promise.resolve(),
    addEventListener(_, fn) { listeners.add(fn); },
    removeEventListener(_, fn) { listeners.delete(fn); },
  };
  const api = new Function('usable', 'navigator', 'baseUrl', 'URL', 'AbortController', 'setTimeout', 'clearTimeout', 'console', 'refresh',
    'let checking=true,supported=false;\n' +
    source('  async function initializeWorker()', '  async function prepareStartupTrack(') +
    '\nreturn { start: ensureWorkerReady, status: () => ({checking,supported}) };')
    (true, { serviceWorker: worker }, 'https://example.test/', URL, AbortController,
      fn => { timeouts.set(++timerId, fn); return timerId; }, id => timeouts.delete(id), { warn() {} }, () => {});
  const first = api.start(), parallel = api.start();
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.equal(first, parallel);
  assert.equal(registered, 1);
  assert.equal(listeners.size, 1);
  for (const fn of [...timeouts.values()]) fn();
  await first;
  assert.deepEqual(api.status(), { checking: false, supported: false });
  assert.equal(listeners.size, 0);
  assert.equal(timeouts.size, 0);
  controller = {};
  await api.start();
  assert.deepEqual(api.status(), { checking: false, supported: true });
  assert.equal(registered, 2);
  await api.start();
  assert.equal(registered, 2);
  assert.equal(listeners.size, 0);
  assert.equal(timeouts.size, 0);
});

test('track confirmation footer skips unchanged writes and preserves progress, locale and ready state', () => {
  let writes = 0, locale = 'en', status = 'downloading', progress = { done: 2, total: 5 };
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
  const confirm = node(), label = node({ 'data-i18n': 'track.select' }), version = node();
  const paint = new Function('confirm', 'actionLabel', 'version', 'packFor', 'stateFor', 'busy', 'trackConfirmView',
    'batch', 't', 'formatNumber', 'setAttributeIfChanged', 'setTextIfChanged',
    "let selectedId='coast', selectedSize=null;\n" +
    source('  function paintSelection()', '  async function refreshSelectedSize()') + '\nreturn paintSelection;')
    (confirm, label, version, () => pack, () => status, { get: () => ({ progress }) },
      (state, _preview, percent) => ({ state, key: state + ' ' + percent, busy: state === 'downloading', disabled: state === 'downloading' }),
      null, key => locale + ':' + key, String, setAttributeIfChanged, setTextIfChanged);
  paint(); writes = 0;
  for (let i = 0; i < 100; i++) paint();
  assert.equal(writes, 0);
  progress = { done: 3, total: 5 }; paint();
  assert.equal(label.textContent, 'en:downloading 60');
  locale = 'zh'; paint();
  assert.equal(label.textContent, 'zh:downloading 60');
  status = 'ready'; paint();
  assert.equal(confirm.disabled, false);
  assert.equal(confirm.hasAttribute('aria-busy'), false);
  assert.equal(confirm.dataset.confirmState, 'ready');
});
