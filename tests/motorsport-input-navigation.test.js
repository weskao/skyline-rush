import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dialogTabIndex } from '../src/dialog-navigation.ts';
import { canOpenControlsPanel } from '../src/controls-panels-ui.ts';

// Exercise actual controller event handlers without loading the WebGL scene.
function source(path, start, end) {
  const text = readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
  const from = text.indexOf(start), to = text.indexOf(end, from);
  assert.ok(from >= 0 && to > from);
  return stripTypeScriptTypes(text.slice(from, to));
}

test('mode keyboard navigation opens the compact picker, skips disabled buttons and never commits on focus', () => {
  const setup = { scrollTop: 126 };
  const smallPortrait = { matches: false };
  const shortLandscape = { matches: false };
  let folded = false;
  const doc = { activeElement: null, body: { matches: () => folded },
    querySelectorAll: () => buttons, getElementById: () => intro };
  const make = () => ({
    attrs: {}, dataset: {}, listeners: {}, disabled: false,
    addEventListener(key, fn) { this.listeners[key] = fn; },
    setAttribute(key, value) { this.attrs[key] = value; },
    getAttribute(key) { return this.attrs[key]; },
    focus() { doc.activeElement = this; },
    getClientRects() { return mode.attrs['aria-expanded'] === 'true' ? [{}] : []; },
  });
  const mode = make(), intro = make(), back = make(), done = make(), buttons = Array.from({ length: 4 }, make);
  doc.getElementById = id => id === 'mode-gallery-back' ? back : id === 'mode-gallery-done' ? done : intro;
  mode.attrs['aria-expanded'] = 'false';
  buttons[1].attrs['aria-pressed'] = 'true';
  buttons[2].disabled = true;
  new Function('mode', 'document', 'dialog', 'dialogTabIndex', 'fitPortraitModes', 'setup', 'smallPortrait', 'shortLandscape',
    source('race-lobby-ui.ts', "  const setModesExpanded =", "  opener.addEventListener('click'"))
    (mode, doc, { open: false }, dialogTabIndex, () => {}, setup, smallPortrait, shortLandscape);
  function key(key) {
    const event = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
    intro.listeners.keydown(event);
    return event;
  }
  mode.focus();
  const arrow = key('ArrowDown');
  assert.equal(doc.activeElement, buttons[1]);
  assert.ok(arrow.prevented && arrow.stopped);
  key('ArrowRight'); assert.equal(doc.activeElement, buttons[3]);
  key('ArrowRight'); assert.equal(doc.activeElement, buttons[0]);
  key('End'); assert.equal(doc.activeElement, buttons[3]);
  key('Home'); assert.equal(doc.activeElement, buttons[0]);
  assert.deepEqual(buttons.filter(button => button.attrs['aria-pressed'] === 'true'), [buttons[1]]);
  key('Escape'); assert.equal(doc.activeElement, mode);
  assert.equal(mode.attrs['aria-expanded'], 'false');
  mode.listeners.click(); back.listeners.click();
  assert.equal(mode.attrs['aria-expanded'], 'false');
  assert.equal(doc.activeElement, mode);
  mode.listeners.click(); done.listeners.click();
  assert.equal(mode.attrs['aria-expanded'], 'false');
  assert.equal(doc.activeElement, mode);
  const unrelated = make(); unrelated.focus();
  const other = key('ArrowDown');
  assert.ok(!other.prevented && !other.stopped);
  assert.equal(doc.activeElement, unrelated);

  // Regular layouts keep their scroll position. Compact portrait opens at the
  // header, resets the scroller, and restores the opener on Done.
  assert.equal(setup.scrollTop, 126);
  smallPortrait.matches = true;
  mode.listeners.click();
  assert.equal(doc.activeElement, back);
  assert.equal(setup.scrollTop, 0);
  setup.scrollTop = 205;
  done.listeners.click();
  assert.equal(doc.activeElement, mode);
  assert.equal(setup.scrollTop, 0);
  folded = true;
  setup.scrollTop = 74;
  mode.listeners.click();
  assert.equal(doc.activeElement, mode);
  assert.equal(setup.scrollTop, 74);

  mode.listeners.click(); // Close the folded gallery before switching to a short, non-folded landscape.
  folded = false;
  smallPortrait.matches = false;
  shortLandscape.matches = true;
  intro.scrollTop = 128;
  mode.listeners.click();
  assert.equal(doc.activeElement, back);
  assert.equal(intro.scrollTop, 0);
  assert.equal(setup.scrollTop, 74);
});

test('repeated selection and confirmation while downloading keep the original staged race', async () => {
  const confirm = { disabled: false, dataset: {}, addEventListener(_, fn) { this.click = fn; } };
  const card = { dataset: { track: 'neon' }, addEventListener(_, fn) { this.click = fn; } };
  const dialog = { open: true, addEventListener() {} };
  let applies = 0, downloads = 0, stages = 0, resolve;
  const task = new Promise(r => { resolve = r; });
  const bind = new Function('cards', 'confirm', 'dialog', 'pending', 'onStage', 'trackId', 'downloadSelected',
    'paintSelection', 'applyTrack', 'navigation', 'document', 'dialogTabIndex',
    'let stageVersion = 0; function stage(card) { pending = card; stageVersion++; delete confirm.dataset.confirmPending; onStage(card); }\n' +
    source('race-lobby-ui.ts', '  for (const card of cards) card.addEventListener', '  return { disconnectPreviews'));
  bind([card], confirm, dialog, card, () => stages++, node => node.dataset.track, () => { downloads++; return task; },
    () => {}, () => applies++, { close() { dialog.open = false; } }, { querySelector: () => null }, dialogTabIndex);
  const first = confirm.click();
  card.click();
  const repeated = confirm.click();
  resolve(true);
  await Promise.all([first, repeated]);
  assert.deepEqual([stages, downloads, applies], [0, 1, 1]);
});

test('Tilt permission uses the same settings phases and ignores a late rejection or grant in active driving', async () => {
  let phase = 'finished', grants = 0, applies = 0, resolve, reject;
  const orientation = { requestPermission: () => new Promise((r, j) => { resolve = r; reject = j; }) };
  const create = new Function('window', 'DeviceOrientationEvent', 'getRacePhase', 'canOpenControlsPanel', 'controls',
    'applyControls', 'say', 't', 'tiltStatus', 'clearTimeout', 'setTimeout',
    "let tiltRequest = 0, tiltGranted = false, tiltSeen = false, tiltTimeout, controlPrefs = { mode: 'buttons' };\n" +
    source('touch-controls-ui.ts', '  async function enableTilt()', "  $('#tilt-enable').addEventListener") +
    '\nreturn { enableTilt, prefs: () => controlPrefs };');
  const fixture = create({ isSecureContext: true, DeviceOrientationEvent: orientation }, orientation, () => phase,
    canOpenControlsPanel, { clear() {}, setTilt() { grants++; } }, () => applies++, () => {}, key => key, {}, () => {}, () => 1);
  let pending = fixture.enableTilt();
  resolve('granted'); await pending;
  assert.equal(fixture.prefs().mode, 'tilt');
  assert.equal(grants, 1);
  phase = 'ready'; pending = fixture.enableTilt(); phase = 'racing';
  const before = applies;
  reject(new Error('denied')); await pending;
  assert.equal(applies, before);
  assert.equal(fixture.prefs().mode, 'tilt');
  phase = 'paused'; pending = fixture.enableTilt(); phase = 'countdown';
  resolve('granted'); await pending;
  assert.deepEqual([applies, grants], [before, 1]);
});
