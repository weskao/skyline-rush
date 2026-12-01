import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { dialogNavigation } from '../src/dialog-navigation.ts';

function fixture(t) {
  const win = new EventTarget(), original = new Map();
  const entries = [{}];
  const history = {
    get state() { return entries.at(-1); },
    pushState(value) { entries.push(value); },
    back() { if (entries.length > 1) entries.pop(); win.dispatchEvent(new Event('popstate')); },
  };
  for (const [name, value] of Object.entries({ window: win, history })) {
    original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  t.after(() => { for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
  } });
  const dialog = Object.assign(new EventTarget(), {
    open: false, showModal() { this.open = true; }, close() { this.open = false; },
  });
  const navigation = dialogNavigation(dialog);
  return { dialog, navigation, count: () => getEventListeners(win, 'popstate').length,
    closeEvent: () => dialog.dispatchEvent(new Event('close')) };
}

test('native modal close releases history listener and repeated sessions never accumulate it', t => {
  const f = fixture(t);
  for (let i = 0; i < 20; i++) {
    f.navigation.open();
    assert.equal(f.count(), 1);
    f.dialog.close(); f.closeEvent();
    assert.equal(f.count(), 0);
  }
});

test('a delayed native close event does not detach the reopened modal history listener', t => {
  const f = fixture(t);
  f.navigation.open(); f.dialog.close(); f.navigation.open();
  f.closeEvent();
  assert.equal(f.count(), 1);
  f.navigation.close(true); f.closeEvent();
  assert.equal(f.count(), 0);
  assert.equal(f.dialog.open, false);
});

test('a completed exit animation cannot close a new modal session', async t => {
  const f = fixture(t);
  let resolveAnimation;
  const animation = { finished: new Promise(resolve => { resolveAnimation = resolve; }), cancel() {} };
  f.dialog.animate = () => animation;
  f.navigation.open();
  f.navigation.leave([{ opacity: 0 }], { duration: 100 });
  resolveAnimation();
  f.dialog.close();
  f.navigation.open();
  await Promise.resolve();
  assert.equal(f.dialog.open, true);
  assert.equal(f.count(), 1);
  f.navigation.close(true);
  f.closeEvent();
});
