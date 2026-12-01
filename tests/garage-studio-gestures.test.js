import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { setupGarageStudioGestures } from '../src/garage-studio-gestures.ts';

const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'wheel', 'keydown'];
function fixture() {
  const captures = new Set();
  const preview = Object.assign(new EventTarget(), {
    setPointerCapture: id => captures.add(id), hasPointerCapture: id => captures.has(id),
    releasePointerCapture: id => captures.delete(id),
  });
  let camera = { autoRotate: true }, turns = 0, zooms = 0, clears = 0;
  const controls = setupGarageStudioGestures({ preview, isOpen: () => true, isStudio: () => true,
    camera: () => camera, setCamera: next => { camera = next; },
    rotate: () => { turns++; camera.autoRotate = false; }, zoom: () => { zooms++; }, clearControls: () => { clears++; },
  });
  const send = (type, props) => preview.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  const counts = () => events.map(type => getEventListeners(preview, type).length);
  return { controls, captures, counts, send, stats: () => ({ turns, zooms, clears, orbit: camera.autoRotate }) };
}

test('Garage Studio installs input only while active and never duplicates listeners across visits', () => {
  const f = fixture();
  assert.deepEqual(f.counts(), events.map(() => 0));
  for (let i = 0; i < 20; i++) {
    f.controls.start(); f.controls.start();
    assert.deepEqual(f.counts(), events.map(() => 1));
    f.send('wheel', { deltaY: 1 });
    f.controls.clear(); f.controls.clear();
    assert.deepEqual(f.counts(), events.map(() => 0));
    f.send('wheel', { deltaY: 1 });
  }
  assert.equal(f.stats().zooms, 20);
});

test('leaving Garage Studio releases every captured pointer and removes input handlers', () => {
  const f = fixture();
  f.controls.start();
  f.send('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 10, clientY: 20 });
  f.send('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 50, clientY: 20 });
  assert.equal(f.captures.size, 2);
  f.controls.clear();
  assert.equal(f.captures.size, 0);
  f.send('pointermove', { pointerId: 1, clientX: 20, clientY: 20 });
  assert.equal(f.stats().turns, 0);
});

test('normal drag restores prior orbit when the last contact ends', () => {
  const f = fixture();
  f.controls.start();
  f.send('pointerdown', { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 10, clientY: 20 });
  f.send('pointermove', { pointerId: 1, clientX: 20, clientY: 20 });
  assert.equal(f.stats().orbit, false);
  f.send('pointerup', { pointerId: 1 });
  assert.deepEqual(f.stats(), { turns: 1, zooms: 0, clears: 1, orbit: true });
  f.controls.clear();
});
