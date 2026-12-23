import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { createControls } from '../src/input.ts';
import { DEFAULT_KEY_MAP } from '../src/key-map.ts';

function send(target, type, properties = {}) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, properties);
  target.dispatchEvent(event);
  return event;
}

test('keyboard maps driving and flight; blur releases every held control', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  send(target, 'keydown', { code: 'KeyW' });
  send(target, 'keydown', { code: 'ArrowLeft' });
  const space = send(target, 'keydown', { code: 'Space' });
  assert.deepEqual(controls.read(), { throttle: true, brake: false, steer: -1, fly: true, boost: false, nitro: false });
  assert.ok(space.defaultPrevented);
  send(target, 'blur');
  assert.deepEqual(controls.read(), { throttle: false, brake: false, steer: 0, fly: false, boost: false, nitro: false });
  controls.destroy();
});

test('racing input carries no Rail Assist flag, even from an old saved setting', () => {
  const controls = createControls(new EventTarget(), () => {}, { getSettings: () => ({ railAssist: true }) });
  assert.equal('railAssist' in controls.read(true), false);
  controls.destroy();
});

test('opposite steering cancels; keyup and destroy remove input', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  send(target, 'keydown', { code: 'KeyA' });
  send(target, 'keydown', { code: 'KeyD' });
  assert.equal(controls.read().steer, 0);
  send(target, 'keyup', { code: 'KeyA' });
  assert.equal(controls.read().steer, 1);
  controls.destroy();
  send(target, 'keydown', { code: 'KeyW' });
  assert.equal(controls.read().throttle, false);
});

test('pause action fires once on a held key and clears throttle', () => {
  const target = new EventTarget();
  const actions = [];
  const controls = createControls(target, action => actions.push(action));
  send(target, 'keydown', { code: 'KeyW' });
  send(target, 'keydown', { code: 'Escape' });
  send(target, 'keydown', { code: 'Escape', repeat: true });
  assert.deepEqual(actions, ['pause']);
  assert.equal(controls.read().throttle, false);
});

test('cleared driving keys wait for a fresh press instead of resuming on repeat', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  send(target, 'keydown', { code: 'KeyW' });
  controls.clear();
  send(target, 'keydown', { code: 'KeyW', repeat: true });
  assert.equal(controls.read().throttle, false);
  send(target, 'keyup', { code: 'KeyW' });
  send(target, 'keydown', { code: 'KeyW' });
  assert.equal(controls.read().throttle, true);
});

test('clearing driving input also releases native pointer capture', () => {
  const target = new EventTarget();
  const gas = new EventTarget();
  const pad = new EventTarget();
  const captured = new Map();
  for (const element of [gas, pad]) {
    element.hasPointerCapture = id => captured.get(id) === element;
    element.setPointerCapture = id => captured.set(id, element);
    element.releasePointerCapture = id => captured.delete(id);
  }
  const controls = createControls(target);
  controls.bindButton(gas, 'throttle');
  controls.bindSlidePad(pad);
  for (const [element, pointerId] of [[gas, 1], [pad, 2]]) {
    const down = new Event('pointerdown', { cancelable: true });
    Object.defineProperty(down, 'isTrusted', { value: true });
    element.dispatchEvent(Object.assign(down, { pointerId, clientX: 20, clientY: 20 }));
  }
  assert.equal(captured.size, 2);
  controls.clear();
  assert.equal(controls.read().throttle, false);
  assert.equal(captured.size, 0);
});

test('camera, audio, airflow and auto accelerator shortcuts preserve held driving inputs', () => {
  const target = new EventTarget();
  const actions = [];
  const controls = createControls(target, action => actions.push(action));
  send(target, 'keydown', { code: 'KeyW' });
  send(target, 'keydown', { code: 'Space' });
  for (const code of ['KeyC', 'KeyM', 'F2', 'KeyV']) {
    send(target, 'keydown', { code });
    assert.equal(controls.read().throttle, true);
    assert.equal(controls.read().fly, true);
  }
  send(target, 'keydown', { code: 'KeyV', repeat: true });
  assert.deepEqual(actions, ['camera', 'sound', 'assist', 'airflow']);
  controls.destroy();
});

test('Space on a focused menu button preserves native keyboard activation', () => {
  const button = new EventTarget();
  button.closest = selector => selector.split(',').map(s => s.trim()).includes('button') ? button : null;
  const controls = createControls(button);
  const event = send(button, 'keydown', { code: 'Space' });
  assert.equal(event.defaultPrevented, false);
  assert.equal(controls.read().fly, false);
  controls.destroy();
});

test('the mapped roof key toggles once per press without clearing driving or intercepting browser shortcuts', () => {
  const target = new EventTarget();
  const actions = [];
  let keyMap = DEFAULT_KEY_MAP;
  const controls = createControls(target, action => actions.push(action), { getKeyMap: () => keyMap });
  send(target, 'keydown', { code: 'KeyW' });
  assert.ok(send(target, 'keydown', { code: 'KeyO' }).defaultPrevented);
  send(target, 'keydown', { code: 'KeyO', repeat: true });
  assert.equal(send(target, 'keydown', { code: 'KeyO', metaKey: true }).defaultPrevented, false);
  assert.deepEqual(actions, ['roof']);
  keyMap = { ...keyMap, roof: ['KeyH'] };
  send(target, 'keydown', { code: 'KeyO' });
  send(target, 'keydown', { code: 'KeyH' });
  assert.deepEqual(actions, ['roof', 'roof']);
  assert.equal(controls.read().throttle, true);
  controls.destroy();
});

test('Enter on a focused link or button keeps native activation; elsewhere it still starts the race', () => {
  for (const tag of ['a[href]', 'button']) {
    const actions = [];
    const element = new EventTarget();
    element.closest = selector => selector.split(',').map(part => part.trim()).includes(tag) ? element : null;
    const controls = createControls(element, action => actions.push(action));
    const event = send(element, 'keydown', { code: 'Enter' });
    assert.equal(event.defaultPrevented, false, `${tag}: the browser activates it (the brand link opens the leave prompt)`);
    assert.deepEqual(actions, [], `${tag}: Enter is not also a race action`);
    controls.destroy();
  }
  const actions = [];
  const target = new EventTarget();
  const controls = createControls(target, action => actions.push(action));
  assert.ok(send(target, 'keydown', { code: 'Enter' }).defaultPrevented);
  assert.deepEqual(actions, ['start']);
  controls.destroy();
});

test('Enter and Space on a focused panel summary open it instead of starting the race or flying', () => {
  // A <details> summary (visual settings, Fine tuning, Custom rules) is a native disclosure button.
  const summary = new EventTarget();
  summary.closest = selector => selector.split(',').map(s => s.trim()).includes('summary') ? summary : null;
  const actions = [];
  const controls = createControls(summary, action => actions.push(action));
  for (const code of ['Enter', 'Space']) assert.equal(send(summary, 'keydown', { code }).defaultPrevented, false, code);
  assert.deepEqual(actions, []);
  assert.equal(controls.read().fly, false);
  controls.destroy();
});

test('touch pointer cancellation releases flight without releasing a separate accelerator', () => {
  const target = new EventTarget();
  const fly = new EventTarget();
  const gas = new EventTarget();
  const controls = createControls(target);
  controls.bindButton(fly, 'fly');
  controls.bindButton(gas, 'throttle');
  send(fly, 'pointerdown', { pointerId: 1 });
  send(gas, 'pointerdown', { pointerId: 2 });
  assert.equal(controls.read().fly, true);
  assert.equal(controls.read().throttle, true);
  send(fly, 'pointercancel', { pointerId: 1 });
  assert.equal(controls.read().fly, false);
  assert.equal(controls.read().throttle, true);
  controls.clear();
  assert.equal(controls.read().throttle, false);
  controls.destroy();
});

function padTarget(controls, settings = { fullLock: 100 }) {
  const el = new EventTarget();
  controls.bindSlidePad(el, { getSettings: () => settings });
  return el;
}

test('one touch slides from FLY across the BOOST seam and releases both on cancel', () => {
  const controls = createControls(new EventTarget());
  const fly = new EventTarget(); fly.getBoundingClientRect = () => ({ left: 100, right: 160, top: 0, bottom: 70 });
  const boost = new EventTarget(); boost.getBoundingClientRect = () => ({ left: 40, right: 94, top: 0, bottom: 70 });
  controls.bindButton(fly, 'fly'); controls.bindButton(boost, 'boost');
  send(fly, 'pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 130, clientY: 30 });
  send(fly, 'pointermove', { pointerId: 1, pointerType: 'touch', clientX: 97, clientY: 30 });
  assert.equal(controls.read().fly, true);
  assert.equal(controls.read().boost, true);
  send(fly, 'pointermove', { pointerId: 1, pointerType: 'touch', clientX: 60, clientY: 30 });
  assert.equal(controls.read().fly, false);
  assert.equal(controls.read().boost, true);
  send(fly, 'pointercancel', { pointerId: 1 });
  assert.equal(controls.read().boost, false);
  controls.destroy();
});

// Two steering targets and a separate brake pedal.
const steeringCluster = controls => {
  const button = (control, rect) => { const el = new EventTarget(); el.getBoundingClientRect = () => rect; controls.bindButton(el, control); return el; };
  return {
    left: button('left', { left: 24, right: 80, top: 100, bottom: 160, width: 56, height: 60 }),
    right: button('right', { left: 86, right: 142, top: 100, bottom: 160, width: 56, height: 60 }),
    brake: button('brake', { left: 224, right: 280, top: 100, bottom: 160, width: 56, height: 60 }),
  };
};

test('a steering thumb glides left to right through a neutral gap and releases outside', () => {
  const controls = createControls(new EventTarget());
  const { left } = steeringCluster(controls);
  const move = (x, y) => send(left, 'pointermove', { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y });
  send(left, 'pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 50, clientY: 130 });
  assert.equal(controls.read().steer, -1);
  move(83, 130);
  assert.equal(controls.read().steer, 0);
  move(115, 130);
  assert.equal(controls.read().steer, 1);
  move(115, 167);
  assert.equal(controls.read().steer, 0);
  move(50, 130);
  assert.equal(controls.read().steer, -1);
  send(left, 'pointercancel', { pointerId: 1 });
  move(115, 130);
  assert.equal(controls.read().steer, 0);
  controls.destroy();
});

test('a replaced steering touch cannot reenter either arrow after the new touch takes over', () => {
  const controls = createControls(new EventTarget());
  const { left } = steeringCluster(controls);
  const touch = (type, pointerId, clientX) => send(left, type, { pointerId, pointerType: 'touch', clientX, clientY: 130 });
  touch('pointerdown', 1, 50);
  touch('pointermove', 1, 83);
  touch('pointerdown', 2, 50);
  touch('pointermove', 1, 115);
  assert.equal(controls.read().steer, -1);
  touch('lostpointercapture', 2, 50);
  assert.equal(controls.read().steer, 0);
  controls.destroy();
});

test('crossing the brake with a steering thumb stays neutral until a second thumb presses brake', () => {
  const controls = createControls(new EventTarget());
  const { left, brake } = steeringCluster(controls);
  const touch = (el, type, pointerId, clientX, clientY) => send(el, type, { pointerId, pointerType: 'touch', clientX, clientY });
  touch(left, 'pointerdown', 1, 50, 130);
  touch(left, 'pointermove', 1, 250, 130);
  assert.deepEqual([controls.read().steer, controls.read().brake], [0, false]);
  touch(brake, 'pointerdown', 2, 250, 130);
  touch(left, 'pointermove', 1, 115, 130);
  assert.deepEqual([controls.read().steer, controls.read().brake], [1, true]);
  touch(brake, 'pointerup', 2, 250, 130);
  assert.deepEqual([controls.read().steer, controls.read().brake], [1, false]);
  touch(left, 'pointerup', 1, 115, 130);
  assert.deepEqual([controls.read().steer, controls.read().brake], [0, false]);
  controls.destroy();
});

test('tilt calibrates neutral, ignores invalid samples, handles screen rotation and clears on blur', () => {
  const target = new EventTarget(); target.screen = { orientation: { angle: 0 } };
  const settings = { mode: 'tilt', sensitivity: 1 };
  const controls = createControls(target, () => {}, { getSettings: () => settings });
  controls.setTilt(true);
  send(target, 'deviceorientation', { gamma: 12, beta: 30 });
  assert.equal(controls.read().steer, 0);
  send(target, 'deviceorientation', { gamma: 22, beta: 30 });
  assert.equal(controls.read().steer, 0.5);
  send(target, 'deviceorientation', { gamma: null, beta: null });
  assert.equal(controls.read().steer, 0.5);
  target.screen.orientation.angle = 90;
  send(target, 'deviceorientation', { gamma: 0, beta: 30 });
  assert.equal(controls.read().steer, 0);
  send(target, 'deviceorientation', { gamma: 0, beta: 10 });
  assert.equal(controls.read().steer, -1);
  send(target, 'blur');
  assert.equal(controls.read().steer, 0);
  controls.setTilt(false);
  send(target, 'deviceorientation', { gamma: 0, beta: 50 });
  assert.equal(controls.read().steer, 0);
  controls.destroy();
});

test('slide pad steers analog, reads live fullLock, ignores other pointers\' moves, resets on clear', () => {
  const settings = { fullLock: 100 };
  const controls = createControls(new EventTarget());
  const el = padTarget(controls, settings);
  send(el, 'pointerdown', { pointerId: 1, clientX: 200, clientY: 300 });
  send(el, 'pointermove', { pointerId: 1, clientX: 250, clientY: 300 });
  assert.equal(controls.read().steer, 0.5);
  send(el, 'pointermove', { pointerId: 2, clientX: 0, clientY: 300 });
  assert.equal(controls.read().steer, 0.5);
  settings.fullLock = 50;
  send(el, 'pointermove', { pointerId: 1, clientX: 250, clientY: 300 });
  assert.equal(controls.read().steer, 1);
  send(el, 'pointerup', { pointerId: 2 });
  assert.equal(controls.read().steer, 1);
  send(el, 'pointerup', { pointerId: 1 });
  assert.equal(controls.read().steer, 0);
  send(el, 'pointerdown', { pointerId: 3, clientX: 0, clientY: 0 });
  send(el, 'pointermove', { pointerId: 3, clientX: -25, clientY: 0 });
  assert.equal(controls.read().steer, -0.5);
  controls.clear();
  assert.equal(controls.read().steer, 0);
  controls.destroy();
});

test('keyboard and pad steer combine by larger magnitude', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  const el = padTarget(controls);
  send(target, 'keydown', { code: 'ArrowLeft' });
  send(el, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
  send(el, 'pointermove', { pointerId: 1, clientX: 30, clientY: 0 });
  assert.equal(controls.read().steer, -1);
  send(target, 'keyup', { code: 'ArrowLeft' });
  assert.equal(controls.read().steer, 0.3);
  controls.destroy();
});

test('sliding the pad down brakes without disturbing other controls', () => {
  const controls = createControls(new EventTarget());
  const el = padTarget(controls);
  send(el, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
  assert.equal(controls.read().brake, false);
  send(el, 'pointermove', { pointerId: 1, clientX: 0, clientY: 60 });
  assert.equal(controls.read().brake, true);
  send(el, 'pointercancel', { pointerId: 1 });
  assert.equal(controls.read().brake, false);
  controls.destroy();
});

test('a short downward tug only brakes on the lightest slide-brake setting', () => {
  const controls = createControls(new EventTarget());
  const settings = { fullLock: 60, brakePull: 'balanced' };
  const el = padTarget(controls, settings);
  const tug = (id, dy) => {
    send(el, 'pointerdown', { pointerId: id, clientX: 100, clientY: 100 });
    send(el, 'pointermove', { pointerId: id, clientX: 100, clientY: 100 + dy });
    const { brake } = controls.read();
    send(el, 'pointerup', { pointerId: id });
    return brake;
  };
  assert.equal(tug(1, 45), false);
  settings.brakePull = 'light';
  assert.equal(tug(2, 45), true);
  settings.brakePull = 'firm';
  assert.equal(tug(3, 56), false);
  assert.equal(tug(4, 66), true);
  controls.destroy();
});

test('toggle fly latches on tap, survives release, clears via setFly/clear; hold mode unchanged', () => {
  const controls = createControls(new EventTarget());
  const fly = new EventTarget();
  controls.bindButton(fly, 'fly');
  send(fly, 'pointerdown', { pointerId: 1 });
  send(fly, 'pointerup', { pointerId: 1 });
  assert.equal(controls.read().fly, false);
  controls.setFlyMode('toggle');
  send(fly, 'pointerdown', { pointerId: 1 });
  send(fly, 'pointerup', { pointerId: 1 });
  assert.equal(controls.read().fly, true);
  send(fly, 'pointerdown', { pointerId: 1 });
  send(fly, 'pointerup', { pointerId: 1 });
  assert.equal(controls.read().fly, false);
  controls.toggleFly();
  assert.equal(controls.read().fly, true);
  controls.setFly(false);
  assert.equal(controls.read().fly, false);
  controls.toggleFly();
  controls.clear();
  assert.equal(controls.read().fly, false);
  controls.destroy();
});

test('Space, Shift and E/X drive fly, boost and nitro; old J/K/L alternates are unbound', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  for (const [code, name] of [['KeyE', 'nitro'], ['KeyX', 'nitro'], ['Space', 'fly'], ['ShiftLeft', 'boost'], ['ShiftRight', 'boost']]) {
    send(target, 'keydown', { code });
    assert.equal(controls.read()[name], true, code);
    send(target, 'keyup', { code });
    assert.equal(controls.read()[name], false, code);
  }
  for (const code of ['KeyJ', 'KeyK', 'KeyL']) assert.equal(send(target, 'keydown', { code }).defaultPrevented, false, code);
  assert.deepEqual([controls.read().fly, controls.read().boost, controls.read().nitro], [false, false, false]);
  controls.destroy();
});

test('input follows the saved key map as it changes and ignores unbound keys', () => {
  const target = new EventTarget();
  let keyMap = { ...DEFAULT_KEY_MAP, fly: ['KeyF'], boost: ['Space'] };
  const controls = createControls(target, () => {}, { getKeyMap: () => keyMap });
  const space = send(target, 'keydown', { code: 'Space' });
  assert.deepEqual([controls.read().boost, controls.read().fly], [true, false]);
  assert.ok(space.defaultPrevented);
  send(target, 'keyup', { code: 'Space' });
  const shift = send(target, 'keydown', { code: 'ShiftLeft' });
  assert.equal(controls.read().boost, false);
  assert.equal(shift.defaultPrevented, false);
  keyMap = DEFAULT_KEY_MAP;
  send(target, 'keydown', { code: 'ShiftLeft' });
  assert.equal(controls.read().boost, true);
  controls.destroy();
});

test('two keys bound to one action keep it held until both are released', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  send(target, 'keydown', { code: 'ShiftRight' });
  send(target, 'keydown', { code: 'ShiftLeft' });
  send(target, 'keyup', { code: 'ShiftRight' });
  assert.equal(controls.read().boost, true);
  send(target, 'keyup', { code: 'ShiftLeft' });
  assert.equal(controls.read().boost, false);
  controls.destroy();
});

test('a slide-pad drag down and sideways reads as brake plus steer together (the drift input)', () => {
  const controls = createControls(new EventTarget());
  const el = padTarget(controls);
  send(el, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
  send(el, 'pointermove', { pointerId: 1, clientX: 50, clientY: 60 });
  const input = controls.read();
  assert.equal(input.brake, true);
  assert.equal(input.steer, 0.5);
  assert.equal(input.throttle, false);
  controls.destroy();
});

test('keyboard brake plus a steer key reads as brake plus steer together (the drift input)', () => {
  const target = new EventTarget();
  const controls = createControls(target);
  send(target, 'keydown', { code: 'KeyS' });
  send(target, 'keydown', { code: 'KeyD' });
  assert.equal(controls.read().brake, true);
  assert.equal(controls.read().steer, 1);
  controls.destroy();
});

test('desktop steering sensitivity scales keys and buttons without changing slide full lock', () => {
  const target = new EventTarget();
  const settings = { sensitivity: 0.5, fullLock: 60 };
  const controls = createControls(target, () => {}, { getSettings: () => settings });
  send(target, 'keydown', { code: 'KeyD' });
  assert.equal(controls.read().steer, 0.5);
  send(target, 'keyup', { code: 'KeyD' });
  const pad = padTarget(controls, settings);
  send(pad, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
  send(pad, 'pointermove', { pointerId: 1, clientX: 60, clientY: 0 });
  assert.equal(controls.read().steer, 1);
  controls.destroy();
});

test('layout editing blocks touch controls until editing ends', () => {
  const settings = { editing: true };
  const controls = createControls(new EventTarget(), () => {}, { getSettings: () => settings });
  const button = new EventTarget();
  controls.bindButton(button, 'nitro');
  send(button, 'pointerdown', { pointerId: 1 });
  assert.equal(controls.read().nitro, false);
  settings.editing = false;
  send(button, 'pointerdown', { pointerId: 2 });
  assert.equal(controls.read().nitro, true);
  send(button, 'pointerup', { pointerId: 2 });
  assert.equal(controls.read().nitro, false);
  controls.destroy();
});

// WebKit (iPhone Safari/Chrome) withholds pointerup/pointercancel for a touch that began as an edge-swipe
// back/forward gesture, so a pad pointer can be held forever: the next finger down must take the pad over.
test('the newest finger owns the slide pad, so a pointer whose release never arrives cannot pin the steering', () => {
  const controls = createControls(new EventTarget());
  const el = padTarget(controls);
  send(el, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 300 });
  send(el, 'pointermove', { pointerId: 1, clientX: 100, clientY: 300 });
  assert.equal(controls.read().steer, 1);
  const second = send(el, 'pointerdown', { pointerId: 2, clientX: 200, clientY: 300 });
  assert.ok(second.defaultPrevented);
  assert.equal(controls.read().steer, 0);
  send(el, 'pointermove', { pointerId: 1, clientX: 100, clientY: 300 }); // the stale pointer no longer steers
  send(el, 'pointermove', { pointerId: 2, clientX: 150, clientY: 300 });
  assert.equal(controls.read().steer, -0.5);
  send(el, 'pointerup', { pointerId: 1 }); // a late release of the old pointer changes nothing
  assert.equal(controls.read().steer, -0.5);
  send(el, 'pointerup', { pointerId: 2 });
  assert.equal(controls.read().steer, 0);
  controls.destroy();
});

test('a new touch on a touch button releases an older pointer stuck on that same button', () => {
  const controls = createControls(new EventTarget());
  const right = new EventTarget();
  const gas = new EventTarget();
  controls.bindButton(right, 'right');
  controls.bindButton(gas, 'throttle');
  send(right, 'pointerdown', { pointerId: 1 });
  send(gas, 'pointerdown', { pointerId: 2 });
  send(right, 'pointerdown', { pointerId: 3 });
  assert.equal(controls.read().steer, 1);
  send(right, 'pointerup', { pointerId: 3 });
  assert.equal(controls.read().steer, 0);
  assert.equal(controls.read().throttle, true);
  controls.destroy();
});

test('holding a touch button or the slide pad cancels touchstart, so iOS shows no magnifier loupe', () => {
  const controls = createControls(new EventTarget());
  const gas = new EventTarget();
  const pad = new EventTarget();
  controls.bindButton(gas, 'throttle');
  controls.bindSlidePad(pad);
  // iOS ignores user-select: none for its long-press loupe; only a cancelled touchstart stops it.
  assert.ok(send(gas, 'touchstart').defaultPrevented);
  assert.ok(send(pad, 'touchstart').defaultPrevented);
  // The press still drives the car through pointer events.
  send(gas, 'pointerdown', { pointerId: 1 });
  assert.equal(controls.read().throttle, true);
  controls.destroy();
  assert.equal(send(gas, 'touchstart').defaultPrevented, false);
});

test('clearing during a fold releases both captured thumbs and ignores their subsequent moves', () => {
  const controls = createControls(new EventTarget());
  const steer = new EventTarget(), gas = new EventTarget(), released = [];
  for (const button of [steer, gas]) {
    button.hasPointerCapture = () => true;
    button.releasePointerCapture = id => released.push(id);
  }
  controls.bindButton(steer, 'left');
  controls.bindButton(gas, 'throttle');
  send(steer, 'pointerdown', { pointerId: 4, pointerType: 'touch' });
  send(gas, 'pointerdown', { pointerId: 8, pointerType: 'touch' });
  assert.equal(controls.read().steer, -1);
  assert.equal(controls.read().throttle, true);
  controls.clear();
  assert.deepEqual(released, [4, 8]);
  send(steer, 'pointermove', { pointerId: 4, pointerType: 'touch' });
  send(gas, 'pointermove', { pointerId: 8, pointerType: 'touch' });
  assert.equal(controls.read().steer, 0);
  assert.equal(controls.read().throttle, false);
  controls.destroy();
});

test('motion sensor listener follows Tilt activation and is removed on destroy', () => {
  const target = new EventTarget();
  target.screen = { orientation: { angle: 0 } };
  let readings = 0;
  const controls = createControls(target, () => {}, { getSettings: () => ({ mode: 'tilt', sensitivity: 1 }), onTilt: () => { readings++; } });
  const count = () => getEventListeners(target, 'deviceorientation').length;
  assert.equal(count(), 0, 'non-Tilt sessions must not subscribe to the motion sensor');
  for (let i = 0; i < 20; i++) {
    controls.setTilt(true); controls.setTilt(true);
    assert.equal(count(), 1);
    send(target, 'deviceorientation', { gamma: 10, beta: 30 });
    send(target, 'deviceorientation', { gamma: 20, beta: 30 });
    assert.equal(controls.read().steer, .5);
    controls.setTilt(false); controls.setTilt(false);
    assert.equal(count(), 0);
    send(target, 'deviceorientation', { gamma: 30, beta: 30 });
    assert.equal(controls.read().steer, 0);
  }
  assert.equal(readings, 40);
  controls.setTilt(true);
  controls.destroy();
  assert.equal(count(), 0);
});


// Model WebKit missing the release of a previous touch; releasePointerCapture also
// reports loss synchronously here, exercising the ownership ordering adversarially.
function capturedTouchTarget() {
  const target = new EventTarget(), captured = new Set();
  target.hasPointerCapture = id => captured.has(id);
  target.setPointerCapture = id => captured.add(id);
  target.releasePointerCapture = id => {
    captured.delete(id);
    send(target, 'lostpointercapture', { pointerId: id });
  };
  target.getBoundingClientRect = () => ({ left: 100, right: 160, top: 0, bottom: 70, width: 60, height: 70 });
  const down = (id, x = 130, y = 30) => {
    const event = new Event('pointerdown', { cancelable: true });
    Object.defineProperty(event, 'isTrusted', { value: true });
    target.dispatchEvent(Object.assign(event, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y }));
  };
  return { target, captured, down };
}

for (const action of ['left', 'right', 'brake', 'throttle', 'fly', 'boost', 'nitro']) {
  test(`twenty lost ${action} releases retain only the latest capture`, () => {
    const controls = createControls(new EventTarget());
    const { target, captured, down } = capturedTouchTarget();
    controls.bindButton(target, action);
    const value = () => action === 'left' || action === 'right' ? controls.read().steer !== 0 : controls.read()[action];
    try {
      for (let id = 1; id <= 20; id++) {
        down(id);
        assert.deepEqual([...captured], [id]);
        assert.equal(value(), true);
      }
      send(target, 'pointermove', { pointerId: 1, pointerType: 'touch', clientX: 130, clientY: 30 });
      send(target, 'pointerup', { pointerId: 1 });
      assert.equal(value(), true);
      controls.clear();
      assert.equal(captured.size, 0);
      assert.equal(value(), false);
    } finally { controls.destroy(); }
  });
}

test('slide pad releases replaced capture without clearing its new owner', () => {
  const controls = createControls(new EventTarget());
  const { target, captured, down } = capturedTouchTarget();
  controls.bindSlidePad(target, { getSettings: () => ({ fullLock: 60 }) });
  try {
    for (let id = 1; id <= 20; id++) { down(id); assert.deepEqual([...captured], [id]); }
    send(target, 'pointermove', { pointerId: 20, clientX: 160, clientY: 30 });
    assert.equal(controls.read().steer, .5);
    send(target, 'pointerup', { pointerId: 1 });
    assert.equal(controls.read().steer, .5);
    controls.clear();
    assert.equal(captured.size, 0);
    assert.equal(controls.read().steer, 0);
  } finally { controls.destroy(); }
});

test('a second thumb taking BOOST preserves the first thumb FLY at the seam', () => {
  const controls = createControls(new EventTarget());
  const fly = capturedTouchTarget(), boost = capturedTouchTarget();
  boost.target.getBoundingClientRect = () => ({ left: 40, right: 94, top: 0, bottom: 70 });
  controls.bindButton(fly.target, 'fly');
  controls.bindButton(boost.target, 'boost');
  try {
    fly.down(1);
    send(fly.target, 'pointermove', { pointerId: 1, pointerType: 'touch', clientX: 97, clientY: 30 });
    boost.down(2, 70);
    assert.equal(controls.read().fly, true);
    assert.equal(controls.read().boost, true);
    assert.deepEqual([...fly.captured], [1]);
    assert.deepEqual([...boost.captured], [2]);
    send(boost.target, 'pointerup', { pointerId: 2 });
    assert.equal(controls.read().fly, true);
    assert.equal(controls.read().boost, false);
    controls.clear();
    assert.equal(fly.captured.size, 0);
  } finally { controls.destroy(); }
});

test('toggle FLY replacement releases the old empty capture and still toggles exactly once', () => {
  const controls = createControls(new EventTarget());
  const { target, captured, down } = capturedTouchTarget();
  controls.bindButton(target, 'fly');
  controls.setFlyMode('toggle');
  try {
    down(1);
    assert.equal(controls.read().fly, true);
    down(2);
    assert.equal(controls.read().fly, false);
    assert.deepEqual([...captured], [2]);
    send(target, 'pointerup', { pointerId: 1 });
    assert.equal(controls.read().fly, false);
    controls.clear();
    assert.equal(captured.size, 0);
  } finally { controls.destroy(); }
});

test('Nitro touch shorter than a physics step is consumed exactly once, not by HUD reads', () => {
  const controls = createControls(new EventTarget());
  const button = new EventTarget();
  controls.bindButton(button, 'nitro');
  const fire = (type, pointerId = 1) => send(button, type, { pointerId, pointerType: 'touch' });

  fire('pointerdown');
  fire('pointerup');
  fire('lostpointercapture');
  assert.equal(controls.read().nitro, false);
  assert.equal(controls.read().nitroTap, undefined);
  assert.equal(controls.read(true).nitroTap, true);
  assert.equal(controls.read(true).nitroTap, undefined);

  fire('pointerdown', 2);
  assert.equal(controls.read(true).nitro, true);
  fire('pointerup', 2);
  assert.equal(controls.read(true).nitroTap, undefined, 'an already sampled hold cannot grant a second press');

  fire('pointerdown', 3);
  fire('pointercancel', 3);
  assert.equal(controls.read(true).nitroTap, undefined);
  fire('pointerdown', 4);
  fire('pointerup', 4);
  controls.clear();
  assert.equal(controls.read(true).nitroTap, undefined, 'pause/restart cannot replay a tap');
  controls.destroy();
});
