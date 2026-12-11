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

test('fullscreen mode keyboard navigation skips disabled buttons and restores the original focus and background', () => {
  const document = { activeElement: null, body: { dataset: { phase: 'ready' } } };
  class Control {
    dataset = {};
    attrs = new Map();
    listeners = new Map();
    disabled = false;
    inert = false;
    addEventListener(key, fn) { this.listeners.set(key, fn); }
    setAttribute(key, value) { this.attrs.set(key, value); }
    getAttribute(key) { return this.attrs.get(key) ?? null; }
    removeAttribute(key) { this.attrs.delete(key); }
    focus() { document.activeElement = this; }
  }
  const opener = new Control(), gallery = new Control(), back = new Control(), done = new Control();
  const home = new Control(), editor = new Control(), other = new Control(), locked = new Control();
  editor.id = 'event-lab-dialog'; locked.inert = true;
  home.setAttribute('aria-hidden', 'false');
  const cards = Array.from({ length: 4 }, () => new Control());
  cards[1].setAttribute('aria-pressed', 'true'); cards[2].disabled = true;
  const scrollPanel = { scrollTop: 126 };
  gallery.hidden = true;
  gallery.parentElement = { children: [home, gallery, editor, other, locked] };
  gallery.querySelector = selector => ({ '#mode-gallery-back': back, '#mode-gallery-done': done })[selector];
  gallery.querySelectorAll = selector => selector.startsWith('button') ? cards : [scrollPanel];
  document.querySelector = selector => ({ '#lobby-mode-options': gallery, '#lobby-modes-toggle': opener })[selector] ?? null;
  const window = new Control(), modeGalleryVisible = { value: false };
  const history = {
    state: { unrelated: 'kept' },
    pushState(state) { this.state = state; },
    back() { this.state = { unrelated: 'kept' }; window.listeners.get('popstate')(); },
  };
  const file = readFileSync(new URL('../src/race-mode-gallery-ui.ts', import.meta.url), 'utf8');
  const setup = stripTypeScriptTypes(file.slice(file.indexOf('export function setupModeGallery()')).replace('export function', 'function'));
  new Function('document', 'window', 'history', 'HTMLElement', 'dialogTabIndex', 'historyKey', 'modeGalleryVisible', 'dismiss', 'calmMenuMotion', setup + '\nsetupModeGallery();')
    (document, window, history, Control, dialogTabIndex, 'skylineRushModeGallery', modeGalleryVisible, null, () => true);

  const press = (node, key) => {
    const event = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
    node.listeners.get('keydown')(event);
    return event;
  };
  opener.focus();
  const arrow = press(opener, 'ArrowDown');
  assert.ok(arrow.prevented && arrow.stopped);
  assert.equal(gallery.hidden, false);
  assert.equal(modeGalleryVisible.value, true);
  assert.equal(document.activeElement, cards[1]);
  assert.equal(scrollPanel.scrollTop, 0);
  assert.equal(home.inert, true);
  assert.equal(home.getAttribute('aria-hidden'), 'true');
  assert.equal(editor.inert, false);
  press(gallery, 'ArrowRight'); assert.equal(document.activeElement, cards[3]);
  press(gallery, 'ArrowRight'); assert.equal(document.activeElement, cards[0]);
  press(gallery, 'End'); assert.equal(document.activeElement, cards[3]);
  press(gallery, 'Home'); assert.equal(document.activeElement, cards[0]);
  assert.deepEqual(cards.filter(card => card.getAttribute('aria-pressed') === 'true'), [cards[1]]);
  press(gallery, 'Escape');
  assert.equal(document.activeElement, opener);
  assert.equal(gallery.hidden, true);
  assert.equal(home.inert, false);
  assert.equal(home.getAttribute('aria-hidden'), 'false');
  assert.equal(other.getAttribute('aria-hidden'), null);
  assert.equal(locked.inert, true);
  opener.listeners.get('click')(); assert.equal(document.activeElement, back);
  done.listeners.get('click')(); assert.equal(document.activeElement, opener);
  assert.deepEqual(history.state, { unrelated: 'kept' });
});

test('repeated selection and confirmation while downloading keep the original staged race', async () => {
  const confirm = { disabled: false, dataset: {}, addEventListener(_, fn) { this.click = fn; } };
  const makeCard = track => ({ dataset: { track }, addEventListener(_, fn) { this.click = fn; } });
  const card = makeCard('neon'), other = makeCard('coast');
  const attrs = new Set(), controls = [{ inert: false }, { inert: false }];
  let progressFocus = 0, finishClose, downloads = 0, resolve, animated = false;
  const staged = [], applied = [], revealed = [], covered = [];
  const dialog = {
    open: true,
    dataset: {},
    addEventListener() {},
    querySelector: () => ({ focus() { progressFocus++; } }),
    querySelectorAll: () => controls,
    hasAttribute: key => attrs.has(key),
    toggleAttribute(key, enabled) { if (enabled) attrs.add(key); else attrs.delete(key); },
  };
  const task = new Promise(r => { resolve = r; });
  const bind = new Function('cards', 'confirm', 'dialog', 'initialCard', 'onStage', 'trackId', 'downloadSelected',
    'paintSelection', 'applyTrack', 'dialogNavigation', 'trackFocus', 'document', 'dialogTabIndex', 'calmMenuMotion', 'menuReturnFrames', 'menuReturnOptions', 'coverTrack',
    source('race-lobby-ui.ts', '  const progress = dialog.querySelector', '  setupRouteMapPreview(cards);') +
    'pending = initialCard; function stage(card) { pending = card; stageVersion++; delete confirm.dataset.confirmPending; onStage(card); }\n' +
    source('race-lobby-ui.ts', '  for (const card of cards) card.addEventListener', '  return { disconnectPreviews'));
  bind([card, other], confirm, dialog, card, node => staged.push(node), node => node.dataset.track,
    () => { downloads++; return task; }, () => {}, id => {
      assert.equal(dialog.open, false, 'Home changes only after native close');
      applied.push(id);
    }, (node, _beforeClose, afterClose, canClose) => ({
      close() { assert.fail('normal motion waits for the native exit animation'); },
      leave(frames, options, backdrop) {
        assert.ok(canClose(), 'only successful confirmation unlocks navigation');
        assert.equal(frames.at(-1).opacity, 0);
        assert.ok(options.duration > 0 && backdrop);
        animated = true;
        finishClose = () => { node.open = false; afterClose(); };
      },
    }), { reveal: node => revealed.push(node) }, { querySelector: () => null }, dialogTabIndex,
    () => false, () => [{ opacity: 1 }, { opacity: 0 }], () => ({ duration: 120 }), id => covered.push(id));

  const first = confirm.click();
  assert.ok(controls.every(control => control.inert));
  assert.equal(progressFocus, 1);
  other.click({ pointerType: 'mouse', detail: 1 });
  card.click({ pointerType: 'mouse', detail: 1 });
  const repeated = confirm.click();
  assert.equal(downloads, 1);
  assert.deepEqual(staged, []);
  assert.deepEqual(revealed, []);
  assert.equal(finishClose, undefined);
  resolve(true);
  await Promise.all([first, repeated]);
  assert.ok(animated, 'the verified pack stages the exit before replacing Home');
  assert.deepEqual(covered, ['neon'], 'the loading cover rises before the chooser exit reveals Home');
  assert.equal(dialog.open, true);
  assert.deepEqual(applied, []);
  finishClose();
  assert.ok(controls.every(control => !control.inert));
  assert.deepEqual(applied, ['neon']);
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
