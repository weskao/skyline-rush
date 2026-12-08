import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureSwipeFrame, releaseSwipeSnapshot } from '../src/track-swipe-snapshot.ts';

for (const failure of ['no context', 'draw failure', 'none']) {
  test('swipe snapshot buffer: ' + failure, t => {
    const source = { width: 1280, height: 720 };
    let draws = 0;
    const canvas = { tagName: 'CANVAS', dataset: {}, width: 0, height: 0,
      getContext() {
        if (failure === 'no context') return null;
        return { drawImage(image) {
          assert.equal(image, source);
          draws++;
          if (failure === 'draw failure') throw new Error('draw failed');
        } };
      } };
    const old = Object.getOwnPropertyDescriptor(globalThis, 'document');
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => canvas } });
    t.after(() => { if (old) Object.defineProperty(globalThis, 'document', old); else delete globalThis.document; });
    if (failure === 'none') {
      assert.equal(captureSwipeFrame(source, 'coast'), canvas);
      assert.equal(canvas.width, 1280);
      assert.equal(canvas.height, 720);
      assert.equal(canvas.dataset.swipeTrack, 'coast');
      releaseSwipeSnapshot(canvas);
    } else {
      assert.throws(() => captureSwipeFrame(source, 'coast'), /snapshot context unavailable|draw failed/);
    }
    assert.equal(canvas.width, 0);
    assert.equal(canvas.height, 0);
    assert.equal(source.width, 1280, 'never dispose the live renderer');
    assert.equal(source.height, 720);
    assert.equal(draws, failure === 'no context' ? 0 : 1);
  });
}
