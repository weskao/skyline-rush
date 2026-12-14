import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capturePhoto, createPhotoCaptureQueue } from '../src/photo-capture.ts';

for (const mode of ['success', 'no-context', 'put-error', 'blob-null', 'blob-error']) {
  test('photo readback releases its owned canvas: ' + mode, async t => {
    const pixels = [], canvas = { width: 0, height: 0 };
    const blob = new Blob(['png'], { type: 'image/png' });
    let callback;
    canvas.getContext = () => mode === 'no-context' ? null : {
      putImageData(image) {
        pixels.push(...image.data);
        if (mode === 'put-error') throw new Error('put failed');
      },
    };
    canvas.toBlob = (fn, type) => {
      assert.equal(type, 'image/png');
      if (mode === 'blob-error') throw new Error('encode failed');
      callback = fn;
    };
    const globals = {
      document: { createElement(tag) { assert.equal(tag, 'canvas'); return canvas; } },
      ImageData: class { constructor(data) { this.data = data; } },
    };
    const saved = new Map();
    for (const [key, value] of Object.entries(globals)) {
      saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, { configurable: true, value });
    }
    t.after(() => { for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    } });
    const renderer = {
      getDrawingBufferSize(vector) { vector.x = 1; vector.y = 2; return vector; },
      getContext() { return { readPixels(_x, _y, w, h, _format, _type, target) {
        assert.deepEqual([w, h], [1, 2]); target.set([1,2,3,4,5,6,7,8]);
      } }; },
    };
    const result = capturePhoto(renderer);
    if (mode === 'success' || mode === 'blob-null') {
      assert.deepEqual([canvas.width, canvas.height], [1, 2], 'retain canvas until encoding completes');
      callback(mode === 'success' ? blob : null);
    }
    if (mode === 'success') {
      assert.equal(await result, blob);
      assert.deepEqual(pixels, [5,6,7,8,1,2,3,4]);
    } else await assert.rejects(result);
    assert.deepEqual([canvas.width, canvas.height], [0, 0], 'release temporary canvas on every terminal path');
  });
}

test('photo queue captures once after a complete frame and rejects a duplicate pending request', async () => {
  const renderer = {};
  const blob = new Blob(['png'], { type: 'image/png' });
  let calls = 0;
  const queue = createPhotoCaptureQueue(renderer, async candidate => {
    assert.equal(candidate, renderer);
    calls++;
    return blob;
  });
  queue.flush();
  const waiting = queue.capture();
  await assert.rejects(queue.capture(), /already in progress/);
  assert.equal(calls, 0);
  queue.flush();
  queue.flush();
  assert.equal(await waiting, blob);
  assert.equal(calls, 1);
});
