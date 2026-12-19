import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene, Group, Mesh, BoxGeometry, MeshStandardMaterial, Vector3 } from 'three';
import { createRace } from '../src/game.js';
import { createAeroVFX, dashSamples } from '../src/aero-vfx.js';
import { trackPoint } from '../src/track-paths.ts';
import { vfxSettings } from '../src/vfx-settings.ts';
import { gpuUploadShadow, assertGpuMatchesCpu } from './helpers/gpu-upload-shadow.js';

function fixture() {
  const scene = new Scene(), vehicle = new Group();
  vehicle.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
  scene.add(vehicle);
  const vfx = createAeroVFX(scene, vehicle), race = createRace();
  race.phase = 'racing'; race.player.boosting = true; race.player.speed = 80;
  const options = vfxSettings({ airflow: true });
  const origin = new Vector3();
  const update = (dt = 0.05, center = 0, distance = 0, y = 0) => vfx.update(race, dt, origin.set(center, y, -distance), options, false);
  const vapor = scene.getObjectByName('World space gas wake');
  return { scene, vehicle, vfx, race, options, update, vapor };
}

test('visual settings clamp untrusted persisted values and preserve explicit zeroes', () => {
  const settings = vfxSettings({ afterimages: 99, fov: -4, vaporDensity: NaN, shake: 0, quality: 'ultra', preset: '__proto__' });
  assert.equal(settings.afterimages, 8);
  assert.equal(settings.fov, 0);
  assert.equal(settings.shake, 0);
  assert.equal(settings.vaporDensity, 0.65);
  assert.equal(settings.quality, 'high');
  assert.equal(settings.preset, 'cinematic');
  assert.equal(vfxSettings(null).enabled, true);
});

test('dash sampling covers a short fast displacement and bounds teleport work', () => {
  const from = new Vector3(), to = new Vector3(0, 0, -18), samples = [];
  dashSamples(from, to, 1, 32, t => samples.push(t * 18));
  assert.equal(samples.at(-1), 18);
  assert.ok(samples.every((s, i) => s - (samples[i - 1] || 0) <= 1.001));
  samples.length = 0;
  dashSamples(from, new Vector3(0, 0, -10000), 1, 32, t => samples.push(t * 10000));
  assert.equal(samples.length, 32);
  assert.ok(samples[0] >= 9940);
  assert.equal(samples.at(-1), 10000);
});

test('VFX is read-only to race state, follows rotated anchors and rebases historical vapor', () => {
  const { vehicle, race, update, vapor } = fixture();
  vehicle.rotation.y = Math.PI / 2;
  const before = structuredClone(race);
  update();
  assert.deepEqual(race, before);
  const { alpha, position } = vapor.geometry.attributes;
  const alive = [...alpha.array].flatMap((a, i) => a > 0 ? [i] : []);
  assert.ok(alive.length >= 4);
  for (const i of alive) assert.ok(position.array[i * 3] > 2.39, 'rearward gas rotates into +X');
  const snapshot = position.array.slice();
  vehicle.position.x -= 10;
  update(0, 10, 20);
  for (const i of alive) {
    assert.ok(Math.abs(position.array[i * 3] - snapshot[i * 3] + 10) < 0.0001);
    assert.ok(Math.abs(position.array[i * 3 + 2] - snapshot[i * 3 + 2] - 20) < 0.0001);
  }
});

// User, 2026-11-13: the Frostbite showroom under Reduced Motion failed its stillness gate once dimmer lighting made the
// exhaust shimmer readable. Reduced Motion and Comfortable hold every exhaust/airflow shader clock still.
test('Reduced Motion and Comfortable freeze every exhaust and airflow shader clock in the showroom', () => {
  for (const [calm, comfortable] of [[true, false], [false, true], [false, false]]) {
    const { scene, vfx, race, options } = fixture();
    race.phase = 'ready'; race.player.boosting = false; options.comfortable = comfortable;
    const clocks = () => { const t = []; scene.traverse(o => { const u = o.material?.uniforms?.time; if (u) t.push(u.value); }); return t; };
    vfx.update(race, .05, new Vector3(), options, calm, null, true);
    const first = clocks();
    vfx.update(race, .05, new Vector3(), options, calm, null, true);
    assert.ok(first.length >= 6, 'jets, plume flare/glow, airflow, pressure and ribbon clocks found');
    if (calm || comfortable) assert.deepEqual(clocks(), first, `calm=${calm} comfortable=${comfortable}`);
    else assert.notDeepEqual(clocks(), first, 'full motion keeps animating');
  }
});

test('a calm showroom presents steady airflow from the first frame without dimming active races', () => {
  const { vfx, race, options } = fixture();
  const origin = new Vector3();
  for (const [calm, comfortable] of [[true, false], [false, true]]) {
    options.comfortable = comfortable;
    const first = vfx.update(race, .016, origin, options, calm, null, true);
    const next = vfx.update(race, .05, origin, options, calm, null, true);
    assert.equal(first.reveal, 1, 'no delayed reveal in a calm showroom');
    assert.equal(first.strength, next.strength, 'visible plume and airflow density stay still');
  }
  options.airflow = false;
  assert.equal(vfx.update(race, .016, origin, options, true, null, true).reveal, 0);
  options.airflow = true;
  const raceFrame = vfx.update(race, .016, origin, options, true);
  assert.ok(raceFrame.reveal > 0 && raceFrame.reveal < 1, 'normal race feedback still eases in');
});

test('repeated boost cycles stay bounded, release fades and restart clears every transient', () => {
  const { scene, vfx, race, update, vapor } = fixture();
  const count = scene.children.length;
  const array = vapor.geometry.attributes.position.array;
  for (let i = 0; i < 600; i++) { race.player.boosting = i % 20 < 10; update(); }
  assert.equal(scene.children.length, count);
  assert.equal(vapor.geometry.attributes.position.array, array);
  assert.ok([...array].every(Number.isFinite));
  race.player.boosting = false;
  for (let i = 0; i < 100; i++) update();
  assert.ok(vapor.geometry.attributes.alpha.array.every(a => a === 0));
  race.player.boosting = true; update();
  assert.ok(vapor.geometry.attributes.alpha.array.some(a => a > 0));
  vfx.reset();
  assert.ok(vapor.geometry.attributes.alpha.array.every(a => a === 0));
  assert.ok(vfx.worldEffects.children.filter(child => child.isLineSegments).every(child => !child.visible));
});

test('NITRO and drift rewards ignite the existing exhaust without a held BOOST input', () => {
  for (const reserve of ['nitroTime', 'miniBoost']) {
    const { race, update, vapor, vfx } = fixture();
    race.player.boosting = false;
    race.player[reserve] = 1;
    const feedback = update();
    assert.ok(feedback.strength > 0.8, `${reserve} ignites boost feedback`);
    assert.ok(vapor.geometry.attributes.alpha.array.some(alpha => alpha > 0), `${reserve} emits exhaust`);
    race.player[reserve] = 0;
    for (let i = 0; i < 100; i++) update();
    assert.ok(vapor.geometry.attributes.alpha.array.every(alpha => alpha === 0));
    vfx.reset();
    race.phase = 'paused';
    race.player[reserve] = 1;
    assert.equal(update().strength, 0, 'paused rewards cannot ignite exhaust');
  }
});

test('collision discontinuity never interpolates exhaust through the rejected path', () => {
  const { vehicle, race, update, vapor, vfx } = fixture();
  update(); vfx.reset(); update(0);
  vehicle.position.z = -40;
  race.player.impact = { time: 1 };
  update();
  const { alpha, position } = vapor.geometry.attributes;
  assert.ok(alpha.array.some(a => a > 0));
  for (let i = 0; i < alpha.array.length; i++) if (alpha.array[i] > 0) assert.ok(position.array[i * 3 + 2] < -30);
});

function rollingTrace(speed = 80, omega = 5, quality = 'high') {
  const f = fixture();
  f.race.player.boosting = false; f.race.player.speed = speed;
  f.race.player.altitude = f.vehicle.position.y = 6;
  f.race.player.trick = { dir: Math.sign(omega), time: .3, done: false };
  f.options.airflow = false; f.options.quality = quality;
  f.update(0);
  f.vehicle.position.z = -speed * .1; f.vehicle.rotation.z = omega * .1;
  f.update(.1);
  f.ribbon = f.scene.getObjectByName('Continuous dash ribbon');
  return f;
}
const live = geometry => [...geometry.attributes.alpha.array].flatMap((a, i) => a > 0 ? [i] : []);
const point = (geometry, i) => new Vector3().fromBufferAttribute(geometry.attributes.position, i);
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

test('roll markers stay in still air while the rotating car sees opposite angular motion', () => {
  for (const dir of [-1, 1]) {
    const f = rollingTrace(80, dir * 5), g = f.vapor.geometry, indices = live(g);
    assert.ok(indices.length > 0);
    const old = indices.map(i => point(g, i));
    const local = old.map(p => p.clone().sub(f.vehicle.position).applyQuaternion(f.vehicle.quaternion.clone().invert()));
    f.options.vaporDensity = 0; f.vehicle.position.z -= 4; f.vehicle.rotation.z += dir * .2; f.update(.05);
    indices.forEach((i, j) => {
      assert.ok(point(g, i).distanceTo(old[j]) < .0001, 'ambient marker has no artificial exhaust velocity');
      const q = point(g, i).sub(f.vehicle.position).applyQuaternion(f.vehicle.quaternion.clone().invert());
      assert.ok(Math.abs(q.z - local[j].z - 4) < .0001);
      assert.ok(Math.abs(angle(Math.atan2(q.y, q.x) - Math.atan2(local[j].y, local[j].x)) + dir * .2) < .0001);
    });
  }
});

test('both wake sides use dphi/dz = -omega/U and twice the speed gives twice the pitch', () => {
  const pitches = [];
  for (const speed of [40, 80]) for (const omega of [-5, 5]) {
    const f = rollingTrace(speed, omega), g = f.vapor.geometry;
    for (const port of [0, 3]) {
      const indices = live(g).filter(i => i % 4 === port);
      assert.ok(indices.length > 1);
      const a = point(g, indices[0]).sub(f.vehicle.position), b = point(g, indices.at(-1)).sub(f.vehicle.position);
      const slope = angle(Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x)) / (b.z - a.z);
      assert.ok(Math.abs(slope + omega / speed) < .0001, `${speed}/${omega}/${port}: ${slope}`);
      if (omega === 5 && port === 0) pitches.push(2 * Math.PI / Math.abs(slope));
    }
  }
  assert.ok(Math.abs(pitches[1] / pitches[0] - 2) < .0001);
});

test('real roll uses world-space streak edges without enabling attached airflow or BOOST jets', () => {
  const f = rollingTrace();
  assert.ok(live(f.ribbon.geometry).length > 0);
  assert.ok(f.ribbon.geometry.attributes.rollWake.array.some(x => x === 1));
  assert.equal(f.ribbon.parent.parent, f.scene, 'the ribbon remains world-space, independent of the car pose');
  const local = f.scene.getObjectByName('Airflow showcase');
  assert.equal(local.children.find(x => x.geometry?.attributes.flowType).visible, false);
  assert.ok(local.getObjectByName('Rear ports').children.filter(x => x.name.startsWith('Cold gas')).every(x => !x.visible));
  assert.equal(f.race.player.boosting, false);
});

test('Low disables roll trails and Medium/High increase sampling without new geometry', () => {
  const counts = ['low', 'medium', 'high'].map(quality => {
    const f = rollingTrace(80, 5, quality), count = live(f.ribbon.geometry).length;
    f.vfx.reset();
    assert.equal(live(f.vapor.geometry).length, 0); assert.equal(live(f.ribbon.geometry).length, 0);
    return count;
  });
  assert.equal(counts[0], 0); assert.ok(counts[1] > 0); assert.ok(counts[2] > counts[1]);
});

test('roll history pauses, fades after trick completion or cancellation, and never mutates race', () => {
  for (const trick of [null, { dir: 1, time: .8, done: true }]) {
    const f = rollingTrace(), before = structuredClone(f.race);
    f.update(0); assert.deepEqual(f.race, before);
    const alpha = f.ribbon.geometry.attributes.alpha.array.slice();
    f.race.phase = 'paused'; f.update(0); assert.deepEqual(f.ribbon.geometry.attributes.alpha.array, alpha);
    f.race.phase = 'racing'; f.race.player.trick = trick; f.update();
    assert.ok(live(f.ribbon.geometry).length > 0);
    for (let i = 0; i < 60; i++) f.update();
    assert.equal(live(f.ribbon.geometry).length, 0); assert.equal(live(f.vapor.geometry).length, 0);
  }
});

test('disabling roll settings immediately clears emitted roll history', () => {
  for (const [key, value] of [['enabled', false], ['quality', 'low'], ['airflowDensity', 0], ['airflowOpacity', 0], ['comfortable', true], ['reducedMotion', true]]) {
    const f = rollingTrace(); assert.ok(live(f.vapor.geometry).length > 0);
    if (key !== 'reducedMotion') f.options[key] = value;
    f.vfx.update(f.race, .05, new Vector3(), f.options, key === 'reducedMotion');
    assert.equal(live(f.ribbon.geometry).length, 0, key); assert.equal(live(f.vapor.geometry).length, 0, key);
  }
});

test('historical wake survives full XYZ floating-origin shifts on elevated and curved tracks', () => {
  for (const [track, distance] of [['coast', 200], ['neon', 200], ['canyon', 200], ['aurora', 200], ['spiral', 1300], ['taipei', 200], ['tokyo', 200], ['alpine', 2008], ['coastal', 200], ['cosmic', 200], ['harbor-circuit', 200]]) {
    const f = fixture(), a = trackPoint(track, distance), b = trackPoint(track, distance + 8);
    f.vehicle.position.y = 6; f.update();
    f.options.vaporDensity = 0; f.update(.05, a.x, -a.z, a.y);
    const g = f.vapor.geometry, indices = live(g), before = indices.map(i => point(g, i).add(a));
    assert.ok(indices.length > 0, track);
    f.vehicle.position.add(a).sub(b); f.update(0, b.x, -b.z, b.y);
    indices.forEach((i, j) => assert.ok(point(g, i).add(b).distanceTo(before[j]) < .0002, track));
  }
});


// Wave 2 RED contracts: the same visual state never writes gameplay physics.
test('wave2 sprint state: NITRO and BOOST have distinct ignition, sustain, recovery and ready phases', async () => {
  const mod = await import('../src/vfx-settings.ts');
  assert.equal(typeof mod.createSprintVfx, 'function', 'four-stage visual controller must exist');
  const sprint = mod.createSprintVfx();
  const input = { phase: 'racing', nitro: false, boost: false, speed: 80, cap: 110, dt: 0.05,
    enabled: true, quality: 'high', reducedMotion: false };
  assert.equal(sprint.update(input).nitro.phase, 'ready');
  let state = sprint.update({ ...input, nitro: true });
  assert.equal(state.nitro.phase, 'ignition');
  assert.ok(state.nitro.ignition > 0);
  for (let i = 0; i < 6; i++) state = sprint.update({ ...input, nitro: true });
  assert.equal(state.nitro.phase, 'sustain');
  assert.equal(state.boost.phase, 'ready');
  assert.ok(state.nitro.intensity > 0);
  state = sprint.update({ ...input, nitro: false });
  assert.equal(state.nitro.phase, 'recovery');
  for (let i = 0; i < 12; i++) state = sprint.update(input);
  assert.equal(state.nitro.phase, 'ready');
  state = sprint.update({ ...input, boost: true });
  assert.equal(state.boost.phase, 'ignition');
  assert.equal(state.nitro.phase, 'ready');
  assert.ok(state.boost.ignition > 0);
});

test('wave2 sprint state: combined effects are bounded, comfort and VFX off suppress camera motion', async () => {
  const mod = await import('../src/vfx-settings.ts');
  assert.equal(typeof mod.createSprintVfx, 'function');
  const sprint = mod.createSprintVfx();
  const base = { phase: 'racing', nitro: true, boost: true, speed: 115, cap: 110, dt: 0.05,
    enabled: true, quality: 'high', reducedMotion: false };
  let state = sprint.update(base);
  for (let i = 0; i < 200; i++) {
    state = sprint.update({ ...base, nitro: i % 4 !== 0, boost: i % 3 !== 0 });
    assert.ok(Number.isFinite(state.power) && state.power >= 0 && state.power <= 1, 'never stacks beyond one');
    assert.ok(Number.isFinite(state.fov) && state.fov >= 0 && state.fov <= 5, 'bounded FOV');
    assert.ok(Number.isFinite(state.blur) && state.blur >= 0 && state.blur <= 1, 'bounded blur');
  }
  state = sprint.update({ ...base, speed: Infinity, dt: Infinity });
  assert.ok([state.power, state.fov, state.blur].every(Number.isFinite), 'invalid race data cannot reach shaders');
  const paused = { ...state.nitro };
  state = sprint.update({ ...base, phase: 'paused', dt: 12 });
  assert.deepEqual(state.nitro, paused, 'pause freezes phase state');
  const high = sprint.update(base);
  const low = sprint.update({ ...base, quality: 'low' });
  assert.ok(low.fov <= high.fov && low.blur <= high.blur, 'low tier cannot cost more');
  const comfort = sprint.update({ ...base, reducedMotion: true });
  assert.equal(comfort.fov, 0);
  assert.equal(comfort.blur, 0);
  const disabled = sprint.update({ ...base, enabled: false });
  assert.equal(disabled.power, 0);
  assert.equal(disabled.nitro.phase, 'ready');
  assert.equal(sprint.update({ ...base, phase: 'ready' }).nitro.phase, 'ready');
  sprint.update(base);
  sprint.reset();
  assert.equal(sprint.update({ ...base, phase: 'paused' }).power, 0, 'restart clears visual state');
});

test('wave2 renderer distinguishes gold NITRO from cyan BOOST with shared geometry and bounded repeated triggers', async () => {
  const { createSprintVfx } = await import('../src/vfx-settings.ts');
  const { scene, vfx, race, options, vehicle } = fixture();
  const sprint = createSprintVfx();
  const input = { phase: 'racing', nitro: false, boost: true, speed: 82, cap: 110,
    dt: 0.05, enabled: true, quality: 'high', reducedMotion: false };
  const flow = vehicle.getObjectByName('Airflow showcase').children[0];
  const initialObjects = scene.children.length;
  let state = sprint.update(input);
  vfx.update(race, 0.05, new Vector3(), options, false, state);
  assert.ok(flow.material.uniforms.nitroMix, 'shader has a reusable NITRO color uniform');
  const cyan = flow.material.uniforms.nitroMix.value;
  race.player.boosting = false; race.player.nitroTime = 1;
  state = sprint.update({ ...input, nitro: true, boost: false });
  vfx.update(race, 0.05, new Vector3(), options, false, state);
  const gold = flow.material.uniforms.nitroMix.value;
  assert.ok(gold > cyan, 'NITRO must be visually distinguishable from BOOST');
  race.player.boosting = true;
  for (let i = 0; i < 60; i++) {
    state = sprint.update({ ...input, nitro: i % 2 === 0, boost: true });
    vfx.update(race, 0.05, new Vector3(), options, false, state);
  }
  assert.equal(scene.children.length, initialObjects, 'no per-trigger scene object allocations');
  assert.ok(flow.material.uniforms.nitroMix.value <= 1, 'shader mix remains bounded');
  vfx.reset();
  assert.equal(scene.children.length, initialObjects, 'reset reuses existing GPU resources');
});

// Before Wave 2 (54de8259) NITRO+BOOST widened the chase camera by boostStrength 1 × the FOV setting on
// every tier (+9.7° with the speed term); Wave 2 scaled it by quality (Low +4.0°, Medium +5.6°, High +7.1°).
test('sprint FOV: NITRO+BOOST widens the camera by the full FOV setting on every tier, Reduced Motion by 0', async () => {
  const { createSprintVfx, sprintFovOffset } = await import('../src/vfx-settings.ts');
  const settle = input => {
    const sprint = createSprintVfx();
    let frame;
    for (let i = 0; i < 20; i++) frame = sprint.update(input); // 1 s: past the ignition punch
    return frame;
  };
  const offsets = {}, comfort = {};
  for (const quality of ['low', 'medium', 'high']) {
    const input = { phase: 'racing', nitro: true, boost: true, speed: 130, cap: 110, dt: 0.05,
      enabled: true, quality, reducedMotion: false };
    const visual = vfxSettings({ quality });
    offsets[quality] = sprintFovOffset(settle(input), visual);
    comfort[quality] = sprintFovOffset(settle({ ...input, reducedMotion: true }), visual);
  }
  assert.equal(vfxSettings().fov, 7, 'default FOV setting');
  assert.deepEqual(offsets, { low: 7, medium: 7, high: 7 }, 'FOV is camera framing, not GPU cost: never tiered');
  assert.deepEqual(comfort, { low: 0, medium: 0, high: 0 }, 'Reduced Motion never widens the camera');
  assert.equal(sprintFovOffset(settle({ phase: 'racing', nitro: true, boost: true, speed: 130, cap: 110, dt: 0.05,
    enabled: true, quality: 'high', reducedMotion: false }), vfxSettings({ enabled: false })), 0, 'VFX off');
});

// The FOV share used to jump to 65% of the sprint on the ignition frame (18.6 deg/s on the first frame).
test('sprint camera: the FOV share ramps in over 0.3 s and the kick clock restarts only on a fresh ignition', async () => {
  const { createSprintVfx } = await import('../src/vfx-settings.ts');
  const sprint = createSprintVfx(), dt = 1 / 60;
  const idle = { phase: 'racing', nitro: false, boost: false, speed: 110, cap: 110, dt, enabled: true, quality: 'high', reducedMotion: false };
  const held = { ...idle, boost: true };
  assert.ok(sprint.update(idle).kick >= 0.25, 'no kick while nothing fires');
  let frame = sprint.update(held);
  assert.equal(frame.kick, 0, 'the kick clock starts with the ignition');
  assert.ok(frame.fov > 0 && frame.fov <= 0.1, `ignition frame FOV share ${frame.fov}: a ramp, not a jump`);
  for (let i = 0, last = frame.fov; i < 20; i++, last = frame.fov) {
    frame = sprint.update(held);
    assert.ok(frame.fov >= last && frame.fov - last <= dt / 0.3 + 1e-9, 'rises at an even rate');
  }
  assert.equal(frame.fov, frame.power, 'at the full sprint share 0.35 s after the ignition');
  assert.ok(Math.abs(frame.kick - 20 * dt) < 1e-9, 'the kick clock runs in race time');
  sprint.update(idle);
  assert.ok(sprint.update(held).kick > 0.3, 'a BOOST that flickers off for a frame does not kick again');
  assert.equal(sprint.update({ ...held, nitro: true }).kick, 0, 'NITRO fired on top of a held BOOST is a fresh ignition');
  for (let i = 0; i < 40; i++) frame = sprint.update(idle);
  assert.equal(frame.fov, 0, 'back to rest after the recovery');
  assert.equal(createSprintVfx().update({ ...held, reducedMotion: true }).fov, 0, 'Reduced Motion never widens the camera');
});

// The sprint pulse alone (0.3 s ramp, faint kick) left NITRO/BOOST without an impact: one smooth ignition punch.
test('sprint camera: a fresh ignition punches the FOV past the held sprint, then settles; comfort and repeats do not', async () => {
  const { createSprintVfx, sprintFovOffset } = await import('../src/vfx-settings.ts');
  const sprint = createSprintVfx(), dt = 1 / 60, visual = vfxSettings();
  const idle = { phase: 'racing', nitro: false, boost: false, speed: 110, cap: 110, dt, enabled: true, quality: 'high', reducedMotion: false };
  const held = { ...idle, boost: true };
  assert.equal(sprint.update(idle).punch, 0, 'no punch while nothing fires');
  const offsets = [], punches = [], blurs = [];
  for (let i = 0; i < 90; i++) { const frame = sprint.update(held); offsets.push(sprintFovOffset(frame, visual)); punches.push(frame.punch); blurs.push(frame.blur); }
  // The camera FOV as src/world.js smooths it (rate 7/s): what the player sees.
  const camera = []; for (const target of offsets) camera.push((camera.at(-1) ?? 0) + (target - (camera.at(-1) ?? 0)) * (1 - Math.exp(-7 * dt)));
  const held1 = camera.at(-1), peak = Math.max(...camera);
  assert.ok(punches[0] < 0.2, `ignition frame punch ${punches[0]}: eased in, not a step`);
  assert.ok(peak - held1 >= 1.5 && peak - held1 <= 3.5, `FOV overshoot ${(peak - held1).toFixed(2)} deg past the held ${held1.toFixed(2)}`);
  assert.ok(camera.slice(1).every((value, i) => Math.abs(value - camera[i]) <= 45 * dt), 'a punch, never a snap: under 45 deg/s');
  assert.equal(punches.at(-1), 0, 'gone 1.5 s after the ignition');
  assert.ok(Math.max(...blurs) > blurs.at(-1) * 1.3, 'the radial blur flashes on the ignition');
  const settled = sprint.update(held);
  assert.ok(Math.abs(settled.blur - 0.6 * settled.power) < 1e-9, `held radial blur unchanged: ${settled.blur} at power ${settled.power}`);
  sprint.update(idle);
  assert.ok(sprint.update(held).punch < 0.01, 'a flickering BOOST does not punch again');
  assert.equal(createSprintVfx().update({ ...held, reducedMotion: true }).punch, 0, 'Reduced Motion never punches');
});

// The car squats on the ignition (nose up, src/vehicle-render-motion.js) before the camera's punch peaks: the camera follows late.
test('car squat: a fresh ignition lifts the nose ahead of the camera punch, then settles; comfort, VFX off and repeats do not', async () => {
  const { createSprintVfx } = await import('../src/vfx-settings.ts');
  const sprint = createSprintVfx(), dt = 1 / 60;
  const idle = { phase: 'racing', nitro: false, boost: false, speed: 110, cap: 110, dt, enabled: true, quality: 'high', reducedMotion: false };
  const held = { ...idle, boost: true };
  assert.equal(sprint.update(idle).squat, 0, 'no squat while nothing fires');
  assert.equal(sprint.frame, sprint.update(idle), 'the frame is readable before this frame\'s update (world.js poses the car first)');
  const squats = [], punches = [];
  for (let i = 0; i < 60; i++) { const frame = sprint.update(held); squats.push(frame.squat); punches.push(frame.punch); }
  const peak = Math.max(...squats), peakAt = squats.indexOf(peak) * dt, punchAt = punches.indexOf(Math.max(...punches)) * dt;
  assert.ok(peak >= 0.9 && peak <= 1, `full squat at top speed: ${peak.toFixed(3)}`);
  assert.ok(squats[0] < 0.3, 'eased in, not a step');
  assert.ok(peakAt <= 0.15 && punchAt - peakAt >= 0.05, `body peaks at ${peakAt.toFixed(3)} s, the camera punch at ${punchAt.toFixed(3)} s`);
  assert.ok(squats.slice(Math.ceil(0.5 / dt)).every(value => value === 0), 'settled within 0.5 s');
  sprint.update(idle);
  assert.ok(sprint.update(held).squat < 0.01, 'a flickering BOOST does not squat again');
  assert.equal(createSprintVfx().update({ ...held, reducedMotion: true }).squat, 0, 'Reduced Motion never squats');
  const off = createSprintVfx(); off.update(held);
  assert.equal(off.update({ ...held, enabled: false }).squat, 0, 'VFX off resets the squat');
});

test('cyan NITRO trail replaces the standard gold from the first NITRO frame', async () => {
  const { createSprintVfx } = await import('../src/vfx-settings.ts');
  const firstFrame = skin => {
    const { vfx, race, options, vehicle } = fixture();
    vfx.setSkins(skin ? { 'nitro-trail': skin } : {});
    race.player.boosting = false; race.player.nitroTime = 1;
    const state = createSprintVfx().update({ phase: 'racing', nitro: true, boost: false, speed: 82, cap: 110,
      dt: 0.05, enabled: true, quality: 'high', reducedMotion: false });
    vfx.update(race, 0.05, new Vector3(), options, false, state);
    const flow = vehicle.getObjectByName('Airflow showcase').children[0];
    return { mix: flow.material.uniforms.nitroMix.value, accent: flow.material.uniforms.trailAccent?.value.toArray(),
      shader: flow.material.fragmentShader };
  };
  const standard = firstFrame(null), cyan = firstFrame('nitro-trail-cyan');
  assert.ok(cyan.accent, 'airflow shader carries the NITRO trail skin');
  assert.equal(standard.accent[3], 0, 'standard trail look is unchanged');
  const [r, g, b, weight] = cyan.accent;
  assert.ok(weight * cyan.mix >= 0.5, 'cyan reads in the first NITRO frame (ignition), not after particles build up');
  assert.ok(g > r * 3 && b > r * 3, 'accent is cyan');
  assert.equal(cyan.mix, standard.mix, 'NITRO timing does not depend on the skin');
  assert.ok(cyan.mix > 0.5, 'NITRO colour from the first frame');
  assert.match(cyan.shader, /mix\(vec3\(1\.,\.82,\.4\),trailAccent\.rgb,trailAccent\.a\)/, 'the skin colour takes the NITRO gold slot');
  assert.doesNotMatch(cyan.shader, /trailAccent\.a\*[^;]*vUv\.x/, 'whole streamline, not only the tails');
});

test('AIRFLOW off (V) hides the streamline showcase during BOOST/NITRO; the NITRO trail ribbon and jets stay', async () => {
  const { createSprintVfx } = await import('../src/vfx-settings.ts');
  const run = airflow => {
    const { vfx, race, options, vehicle, scene } = fixture();
    options.airflow = airflow;
    race.player.nitroTime = 2;
    const sprint = createSprintVfx();
    for (let i = 0; i < 20; i++) {
      const state = sprint.update({ phase: 'racing', nitro: true, boost: true, speed: 80, cap: 110,
        dt: 0.05, enabled: true, quality: 'high', reducedMotion: false });
      vehicle.position.z -= 4;
      vfx.update(race, 0.05, new Vector3(), options, false, state);
    }
    const [flow, pressure] = vehicle.getObjectByName('Airflow showcase').children;
    const ribbon = scene.getObjectByName('Continuous dash ribbon');
    const jets = vehicle.getObjectByName('Rear ports').children.filter(child => child.material?.uniforms?.diamonds);
    return { flow: flow.visible, pressure: pressure.visible, ribbon: ribbon.geometry.attributes.alpha.array.some(a => a > 0),
      jets: jets.some(jet => jet.visible) };
  };
  const off = run(false), on = run(true);
  assert.equal(off.flow, false, 'AIRFLOW off: no streamlines while sprinting');
  assert.equal(off.pressure, false, 'AIRFLOW off: no underbody pressure plane while sprinting');
  assert.ok(off.ribbon, 'NITRO trail (and its Garage skin) still shows with AIRFLOW off');
  assert.ok(off.jets, 'thruster jets still show with AIRFLOW off');
  assert.ok(on.flow, 'AIRFLOW on: streamlines still show while sprinting');
});

test('NITRO chain lifts sprint flames, speed lines and FOV per charge, eases back after NITRO', async () => {
  const { createSprintVfx, NITRO_CHAIN_LIFT } = await import('../src/vfx-settings.ts');
  const base = { phase: 'racing', nitro: true, boost: false, speed: 110, cap: 110, dt: 0.05,
    enabled: true, quality: 'high', reducedMotion: false };
  const settle = (sprint, input) => { let s; for (let i = 0; i < 40; i++) s = sprint.update(input); return { ...s }; };
  const levels = [1, 2, 3].map(chain => settle(createSprintVfx(), { ...base, chain }));
  assert.deepEqual(NITRO_CHAIN_LIFT, [1, 1.2, 1.4]);
  levels.forEach((s, i) => {
    assert.ok(Math.abs(s.power - NITRO_CHAIN_LIFT[i]) < 1e-3, `×${i + 1} power ${s.power}`);
    assert.ok(Math.abs(s.fov - NITRO_CHAIN_LIFT[i]) < 1e-3, `×${i + 1} fov ${s.fov}`);
  });
  assert.equal(settle(createSprintVfx(), { ...base, chain: 99 }).power, levels[2].power, 'chain clamps at ×3');
  assert.equal(settle(createSprintVfx(), { ...base, chain: NaN }).power, levels[0].power, 'invalid chain reads as ×1');
  const boostOnly = settle(createSprintVfx(), { ...base, nitro: false, boost: true, chain: 3 });
  assert.ok(boostOnly.power <= 1, 'BOOST alone never takes the NITRO chain lift');
  const sprint = createSprintVfx();
  settle(sprint, { ...base, chain: 3 });
  assert.ok(sprint.update({ ...base, chain: 1 }).power > 1, 'a level change eases instead of snapping');
  assert.ok(settle(sprint, { ...base, nitro: false, chain: 3 }).power < 1e-3, 'NITRO end fades the lift away');
  assert.equal(settle(createSprintVfx(), { ...base, chain: 3, reducedMotion: true }).fov, 0, 'comfort keeps the camera still');
});

test('world feeds the player NITRO chain into the sprint VFX', () => {
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.match(world, /chain: car\.nitroTime > 0 \? car\.nitroBurst : 0/);
});

test('the vapor wake and dash ribbon upload only live primitives, the ribbon draws only those, matching the GPU copy every frame', () => {
  const { scene, race, options, update, vapor } = fixture();
  const ribbon = scene.getObjectByName('Continuous dash ribbon'), gpu = gpuUploadShadow();
  const layers = [vapor.geometry, ribbon.geometry], attributes = layers.flatMap(g => Object.values(g.attributes));
  const check = label => layers.forEach((g, i) => assertGpuMatchesCpu(assert, g, gpu, `${label} layer ${i}`));
  gpu.sync(attributes);
  for (let frame = 0; frame < 30; frame++) {
    race.player.distance += 4;
    if (frame === 15) options.quality = 'low'; // the wake shrinks to a quarter mid-flight
    update(0.016, 0, race.player.distance);
    if (frame >= 5 && frame < 10) continue; // not rendered for a few frames
    assert.ok(attributes.every(a => a.updateRanges.length <= 1), 'pending ranges stay bounded');
    gpu.sync(attributes);
    check(`frame ${frame}`);
  }
  assert.ok(vapor.geometry.attributes.alpha.array.some(a => a > 0) && ribbon.geometry.attributes.alpha.array.some(a => a > 0));
  race.player.boosting = false;
  for (let frame = 0; frame < 120; frame++) { update(0.016, 0, race.player.distance); gpu.sync(attributes); }
  update(0.016, 0, race.player.distance);
  assert.equal(gpu.sync(attributes), 0, 'an expired wake and ribbon upload nothing');
  assert.equal(ribbon.geometry.drawRange.count, 0, 'the ribbon draws nothing');
  check('expired'); // the wake keeps its quality budget as draw range, every point of it alpha 0 (clipped) on the GPU
});

test('zero-alpha wake points and ribbon vertices are clipped before rasterising (no pixel change when drawn)', () => {
  const { scene, vapor } = fixture();
  const ribbon = scene.getObjectByName('Continuous dash ribbon');
  // Vapor: NormalBlending and a vAlpha<=0 discard; ribbon: AdditiveBlending, alpha shared by a segment's 6 vertices.
  for (const shader of [vapor.material.vertexShader, ribbon.material.vertexShader])
    assert.match(shader, /if\(alpha<=0\.\)\{gl_Position=vec4\(2\.,2\.,2\.,1\.\);(gl_PointSize=0\.;)?return;\}/);
});

test('the additive dash ribbon draws after the car\'s normal-blended transparent parts, whatever its stale sort sphere', async () => {
  // three sorts transparent items by renderOrder, then depth of the geometry's bounding sphere, computed once at the
  // first draw. The ribbon's buffer then holds nothing meaningful (all zeros: the render-space origin, near the car),
  // so depth alone can draw the glow first and let the car's paint cover the part of the trail in front of it.
  const { WebGLRenderList } = await import('three/src/renderers/webgl/WebGLRenderLists.js');
  const { scene } = fixture(), ribbon = scene.getObjectByName('Continuous dash ribbon');
  const shell = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ transparent: true, opacity: 0.98 }));
  const list = new WebGLRenderList();
  list.init();
  list.push(shell, shell.geometry, shell.material, 0, 0.5, null, {});
  list.push(ribbon, ribbon.geometry, ribbon.material, 0, 0.9, null, {}); // stale sphere farther from the camera than the car
  list.sort();
  assert.deepEqual(list.transparent.map(item => item.object.name || 'car paint'), ['car paint', 'Continuous dash ribbon']);
});

test('ground suction is visible at zero speed and follows clearance, not the road elevation', () => {
  const { vehicle, vfx, race, options, update } = fixture();
  const pressure = vfx.group.children.find(mesh => mesh.geometry?.type === 'PlaneGeometry');
  assert.ok(pressure);
  race.player.speed = 0; race.player.boosting = false; race.player.altitude = 0;
  options.aeroMode = 'downforce';
  for (let i=0; i<30; i++) update();
  const parked = pressure.material.uniforms.power.value;
  assert.ok(parked > 0.85);
  assert.equal(pressure.visible, true);
  vehicle.position.y = 6;
  update(0);
  assert.equal(pressure.visible, true, 'a raised road does not break the pressure seal');
  assert.equal(pressure.material.uniforms.power.value, parked);
  race.player.altitude = .35;
  update(0);
  assert.ok(pressure.material.uniforms.power.value > 0 && pressure.material.uniforms.power.value < parked);
  race.player.altitude = 1;
  update(0);
  assert.equal(pressure.visible, false, 'the ground-effect cue must not float with the car');
  assert.equal(pressure.material.uniforms.power.value, 0);
  race.player.altitude = 0; options.suction = 0;
  update(0);
  assert.equal(pressure.visible, false, 'zero suction skips the draw');
});

test('the airflow streamline and pressure shaders live in their own module', async () => {
  const { createAirflowMaterial, createPressureMaterial } = await import('../src/airflow-shaders.js');
  const flow = createAirflowMaterial(), pressure = createPressureMaterial();
  for (const name of ['time', 'power', 'wakeRange', 'rippleScale', 'skinTint', 'skinPattern', 'trailAccent', 'edgeDetail']) assert.ok(name in flow.uniforms, `flow uniform ${name}`);
  for (const name of ['power', 'time', 'skinTint']) assert.ok(name in pressure.uniforms, `pressure uniform ${name}`);
  assert.notEqual(createAirflowMaterial().uniforms.skinTint.value, flow.uniforms.skinTint.value, 'each call owns its uniforms');
  const aero = readFileSync(new URL('../src/aero-vfx.js', import.meta.url), 'utf8');
  assert.doesNotMatch(aero, /vertexShader|fragmentShader/, 'aero-vfx.js no longer holds shader source');
});

test('every parked airflow showcase runs the streams at the Garage (non-showroom) speed; racing still follows the car', async () => {
  const { SHOWROOM } = await import('../src/sprint-plume.ts');
  const { SHOWCASE_AIRFLOW_STRENGTH, airflowTravelSpeed } = await import('../src/aero-vfx.js');
  // One stage per surface, driven the way its caller drives it.
  const surface = (phase, driver, studioDemo, settings = {}, sprintFrame = null, cinematicRoad = false) => {
    const scene = new Scene(), vehicle = new Group();
    vehicle.userData.body = new Mesh(new BoxGeometry(2, 1, 4));
    scene.add(vehicle);
    const vfx = createAeroVFX(scene, vehicle), race = { phase, player: { speed: 0, boosting: false, nitroTime: 0, miniBoost: 0, impact: null, altitude: 0, trick: null, ...driver } };
    const options = vfxSettings({ airflow: true, ...settings }), origin = new Vector3();
    const flow = vfx.group.children.find(mesh => mesh.material?.uniforms?.speed);
    for (let i = 0; i < 90; i++) vfx.update(race, 1 / 60, origin, options, false, sprintFrame, studioDemo, false, cinematicRoad);
    return flow.material.uniforms.speed.value;
  };
  const idleSprint = { power: 0, lightPower: 0, nitroMix: 0, lines: 0 };
  // Garage with 展示間 off: the Home stage behind the Garage panel (world.js, garageHomePreview).
  const garage = surface('ready', {}, true, {}, idleSprint);
  assert.equal(garage, airflowTravelSpeed(1, 0, SHOWCASE_AIRFLOW_STRENGTH, false), 'the Garage reference is the parked race formula');
  const studio = { speed: SHOWROOM.speed };
  const cases = {
    'Garage 展示間 / Studio, top sprint tier (garage-stage.ts default)': surface('racing', { ...studio, boosting: true, nitroTime: 1 }, true),
    'Garage 展示間 / Studio, BOOST tier': surface('racing', { ...studio, boosting: true }, true),
    'Garage 展示間 / Studio, NITRO tier': surface('racing', { ...studio, nitroTime: 1 }, true),
    'Home upcoming-track stage and its Garage preview (upcoming-showcase.ts)': surface('racing', { ...studio, boosting: true, nitroTime: 1 }, true),
    'Home classic track preview': surface('ready', {}, false, {}, idleSprint),
  };
  for (const [name, speed] of Object.entries(cases)) assert.ok(Math.abs(speed - garage) < 1e-9, `${name}: ${speed} vs Garage ${garage}`);
  assert.ok(Math.abs(surface('racing', { ...studio, boosting: true, nitroTime: 1 }, true, { airflowSpeed: 2 }) - 2 * garage) < 1e-9,
    'the Airflow speed setting still scales every showcase');
  // Live racing and driving films keep following the car (unchanged).
  const race80 = surface('racing', { speed: 80 }, false), race160 = surface('racing', { speed: 160 }, false);
  assert.ok(Math.abs(race80 - (0.45 + 80 / 90)) < 1e-9, `race at 80: ${race80}`);
  assert.ok(race160 > race80, 'racing streams speed up with the car');
  const film = surface('racing', { speed: 160 }, false, {}, null, true);
  assert.ok(Math.abs(film - race160) < 1e-9, 'a driving film follows its car like the race');
});
