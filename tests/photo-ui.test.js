import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupPhotoUI } from '../src/photo-ui.ts';

function fixture(t) {
  const elements = new Map(), views = [], cues = [], requests = [], urls = [], revoked = [], timers = [];
  let downloads = 0, throwDownload = false;
  function node() {
    const listeners = new Map();
    return { open: false, disabled: false, value: '45', textContent: '',
      addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      emit(type) { return Promise.all([...listeners.get(type) ?? []].map(fn => fn({ currentTarget: this, preventDefault() {} }))); },
      focus() {}, showModal() { this.open = true; }, close() { this.open = false; },
    };
  }
  const el = selector => { if (!elements.has(selector)) elements.set(selector, node()); return elements.get(selector); };
  const classes = new Set(), entries = [{}], win = node();
  const world = { setPhotoView: value => views.push(value), capturePhoto: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) };
  const globals = {
    document: { querySelector: el, body: { classList: { add: name => classes.add(name), remove: name => classes.delete(name) } },
      createElement: () => ({ click() { if (throwDownload) throw Error('download blocked'); downloads++; } }) },
    window: win, history: { get state() { return entries.at(-1); }, pushState(value) { entries.push(value); }, back() {} },
    URL: { createObjectURL() { const url = 'blob:' + (urls.length + 1); urls.push(url); return url; }, revokeObjectURL: url => revoked.push(url) },
    setTimeout: fn => { timers.push(fn); return timers.length; },
  };
  const saved = new Map();
  for (const [key, value] of Object.entries(globals)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  t.after(() => { for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
  } });
  setupPhotoUI({ getRace: () => ({ mode: 'free', phase: 'paused', trackId: 'coast' }), getWorld: () => world, cue: name => cues.push(name) });
  const dialog = el('#photo-screen'), save = el('#photo-save');
  return { dialog, save, views, classes, requests, urls, revoked, timers, cues, status: el('#photo-status'),
    open: () => el('#photo-open').emit('click'), close: async () => { dialog.close(); await dialog.emit('close'); },
    downloads: () => downloads, blockDownload: () => { throwDownload = true; } };
}

test('native close restores the scene and an old capture cannot mutate a reopened photo studio', async t => {
  const f = fixture(t);
  await f.open();
  const old = f.save.emit('click');
  await f.close();
  assert.equal(f.views.at(-1), null);
  assert.equal(f.classes.has('photo-studio'), false);
  assert.equal(f.save.disabled, false);
  await f.open();
  const status = f.status.textContent;
  const current = f.save.emit('click');
  f.requests[0].resolve({});
  await old;
  assert.equal(f.save.disabled, true);
  assert.equal(f.status.textContent, status);
  assert.equal(f.downloads(), 0);
  assert.equal(f.urls.length, 0);
  f.requests[1].resolve({});
  await current;
  assert.equal(f.downloads(), 1);
  assert.equal(f.save.disabled, false);
  f.timers[0]();
  assert.deepEqual(f.revoked, ['blob:1']);
  await f.close();
});

test('failed download revokes its temporary URL immediately', async t => {
  const f = fixture(t);
  await f.open();
  f.blockDownload();
  const pending = f.save.emit('click');
  f.requests[0].resolve({});
  await pending;
  assert.deepEqual(f.revoked, ['blob:1']);
  assert.equal(f.timers.length, 0);
  assert.equal(f.save.disabled, false);
  await f.close();
});
