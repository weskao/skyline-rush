import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { setupHistoryDialog } from '../src/history-dialog-ui.ts';

function fixture(t) {
  const win = new EventTarget(), entries = [{}], nodes = new Map(), focused = [];
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, Object.assign(new EventTarget(), {
      focus() { focused.push(id); }, dataset: {}, hidden: false, disabled: false,
    }));
    return nodes.get(id);
  };
  const dialog = Object.assign(node('#history-screen'), {
    open: false, showModal() { this.open = true; }, close() { this.open = false; },
  });
  const races = node('races-opener'), daily = node('daily-opener');
  races.dataset.openHistory = 'races'; daily.dataset.openHistory = 'daily';
  const history = {
    get state() { return entries.at(-1); },
    pushState(value) { entries.push(value); },
    back() { entries.pop(); win.dispatchEvent(new Event('popstate')); },
  };
  const document = { querySelector: node, querySelectorAll: () => [races, daily] };
  for (const [key, value] of Object.entries({ window: win, history, document })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  const ui = setupHistoryDialog({ getTrackId: () => 'coast', showHistory() {}, clearControls() {}, calm: () => true, motionOptions: () => ({}) });
  return { ui, dialog, focused, win, races, daily,
    closeEvent: () => dialog.dispatchEvent(new Event('close')) };
}

test('only the current History selection performs deferred focus after close and reopen', async t => {
  const f = fixture(t);
  f.races.dispatchEvent(new Event('click'));
  f.ui.close();
  f.daily.dispatchEvent(new Event('click'));
  f.closeEvent(); // queued close from the previous visit
  await Promise.resolve();
  assert.deepEqual(f.focused, ['#history-tab-daily']);
  assert.equal(f.dialog.open, true);
  assert.equal(getEventListeners(f.win, 'popstate').length, 1);
});

test('closed History restores opener once and does not retain stale focus work', async t => {
  const f = fixture(t);
  for (let i = 0; i < 20; i++) {
    f.races.dispatchEvent(new Event('click'));
    f.ui.close();
    f.closeEvent(); f.closeEvent();
    await Promise.resolve();
    assert.equal(getEventListeners(f.win, 'popstate').length, 0);
  }
  assert.deepEqual(f.focused, Array(20).fill('races-opener'));
});
