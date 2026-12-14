import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrackPreviewVisibility } from '../src/race-lobby-ui.ts';

test('track card visibility is observed only during an open chooser visit', t => {
  const previews = Array.from({length: 5}, () => ({ dataset: {} }));
  const root = { querySelectorAll: () => previews };
  const instances = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'IntersectionObserver');
  class Observer {
    constructor(callback, options) { this.callback = callback; this.root = options.root; this.targets = new Set(); instances.push(this); }
    observe(node) { this.targets.add(node); }
    disconnect() { this.targets.clear(); }
    emit(node, isIntersecting) { this.callback([{ target: node, isIntersecting }]); }
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', { configurable: true, value: Observer });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'IntersectionObserver', original); else delete globalThis.IntersectionObserver; });
  const visibility = createTrackPreviewVisibility(root);
  assert.equal(instances.length, 0, 'closed chooser creates no observer');
  for (let i = 0; i < 20; i++) {
    visibility.start(); visibility.start();
    const current = instances.at(-1);
    assert.equal(instances.length, i + 1);
    assert.equal(current.root, root);
    assert.equal(current.targets.size, 5);
    current.emit(previews[0], true);
    assert.equal(previews[0].dataset.visible, 'true');
    if (i) instances.at(-2).emit(previews[1], true);
    assert.notEqual(previews[1].dataset.visible, 'true');
    visibility.stop(); visibility.stop();
    assert.equal(current.targets.size, 0);
    current.emit(previews[0], true);
    assert.equal(previews[0].dataset.visible, 'false');
  }
});

test('steady intersection state does not rewrite the preview attribute', t => {
  let writes = 0, observer;
  const preview = { dataset: new Proxy({}, { set(target, key, value) { writes++; target[key] = value; return true; } }) };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'IntersectionObserver');
  class Observer {
    constructor(callback) { this.callback = callback; observer = this; }
    observe() {}
    disconnect() {}
    emit(visible) { this.callback([{ target: preview, isIntersecting: visible }]); }
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', { configurable: true, value: Observer });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'IntersectionObserver', original); else delete globalThis.IntersectionObserver; });
  const visibility = createTrackPreviewVisibility({ querySelectorAll: () => [preview] });
  visibility.start();
  observer.emit(true); observer.emit(true);
  assert.equal(writes, 1);
  visibility.stop(); visibility.stop();
  assert.equal(writes, 2);
  observer.emit(true);
  assert.equal(writes, 2);
  assert.equal(preview.dataset.visible, 'false');
});
