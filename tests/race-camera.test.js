import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import * as rig from '../src/race-camera.ts';
import { RACE_CAMERA, raceCameraView, rigBack, rigHeight, rigFov, rigShake, stepCameraSwing } from '../src/race-camera.ts';
import { CAR_HEIGHT, ROAD_LIMIT } from '../src/game.js';
import { MAX_SPEED, NITRO_CAP_BONUS } from '../src/drive-rules.ts';
import { VFX_RANGES, NITRO_CHAIN_LIFT, sprintFovOffset, createSprintVfx } from '../src/vfx-settings.ts';
import { PICKUP_KICK_SHARE } from '../src/pickup-feedback.ts';

const deg = radians => radians * 180 / Math.PI;
const CAR_HALF_LENGTH = 2.4, CAR_WIDTH = 2; // src/aero-vfx.js rear ports sit at z 2.39; wheels span about 2 m
const DRIFT_YAW = 25 * Math.PI / 180; // src/vehicle-render-motion.js smoothDriftYaw
// Measured on the rendered player mesh (Roadster and Crimson GT): the windscreen starts 1.32 m ahead of the car origin,
// the bonnet in front of it falls from 0.81 m to a 0.66 m nose that ends 2.48 m ahead.
const WINDSCREEN_BASE = 1.32, NOSE_TOP = 0.66, NOSE_TIP = 2.48;
const PHONE_PORTRAIT = 390 / 844;
// The rig this replaces (src/world.js before the retune): a high, distant chase and a roof-height first person.
const OLD = { landscape: { back: 12.5, height: 5 }, portrait: { back: 14.5, height: 5 }, firstHeight: 1.7, fov: 57 };

const chase = raceCameraView(0, false), portrait = raceCameraView(0, true), first = raceCameraView(1, false);
const TOP = MAX_SPEED + NITRO_CAP_BONUS, DEFAULT_FOV = VFX_RANGES.fov[4], STRONGEST_FOV = VFX_RANGES.fov[2], DEFAULT_SHAKE = VFX_RANGES.shake[4];
/** The rig at a speed plus the sprint's FOV degrees (sprintFovOffset) and its share (0-1, the re-aim): FOV, dolly distance, look height and eye height. */
const rigAt = (view, speed, sprintFov = 0, share = 0) => {
  const fov = rigFov(view, speed) + sprintFov;
  return { fov, back: rigBack(view, fov), look: typeof rig.rigLook === 'function' ? rig.rigLook(view, fov, share) : view.look, eye: rigHeight(view, 0) };
};
const sprintFov = (setting, power, punch = 0) => sprintFovOffset({ fov: power, punch }, { enabled: true, fov: setting });
/** Cruise to NITRO top speed with the FOV setting `setting`: held BOOST, its ignition punch, NITRO, and a ×3 NITRO punch. */
const sprintStates = setting => [
  ['cruise', MAX_SPEED, 0, 0], ['BOOST', MAX_SPEED, sprintFov(setting, 1), 1], ['BOOST punch', MAX_SPEED, sprintFov(setting, 1, 1), 1],
  ['NITRO top', TOP, sprintFov(setting, 1), 1], ['NITRO x3 punch', TOP, sprintFov(setting, NITRO_CHAIN_LIFT.at(-1), NITRO_CHAIN_LIFT.at(-1)), 1],
];
/** Share of the vertical FOV between the rear bumper's road contact and the top of the nose. */
const frameFill = (back, height, fov) =>
  (deg(Math.atan(height / (back - CAR_HALF_LENGTH))) - deg(Math.atan((height - CAR_HEIGHT) / (back + CAR_HALF_LENGTH)))) / fov;
const horizontalFov = (fov, aspect) => 2 * deg(Math.atan(Math.tan(fov * Math.PI / 360) * aspect));
/** Where a point `ahead` m in front of the camera and `y` m above the road lands on screen: 0 top, 1 bottom. */
const screenY = (view, state, ahead, y) => {
  const pitch = Math.atan((state.eye - state.look) / (state.back + view.ahead));
  return 0.5 + 0.5 * Math.tan(Math.atan((state.eye - y) / ahead) - pitch) / Math.tan(state.fov * Math.PI / 360);
};
/** Screen share (0-1 of width and height) of the car's box seen through the rig on a straight road. */
const carOnScreen = (view, state, aspect) => {
  const eye = new Vector3(0, state.eye, state.back), ahead = new Vector3(0, state.look, -view.ahead).sub(eye).normalize();
  const right = new Vector3(1, 0, 0), up = new Vector3().crossVectors(right, ahead).negate(), t = Math.tan(state.fov * Math.PI / 360);
  const xs = [], ys = [];
  for (const x of [-CAR_WIDTH / 2, CAR_WIDTH / 2]) for (const y of [0, CAR_HEIGHT]) for (const z of [-CAR_HALF_LENGTH, CAR_HALF_LENGTH]) {
    const p = new Vector3(x, y, z).sub(eye), depth = p.dot(ahead);
    xs.push(p.dot(right) / depth / (t * aspect)); ys.push(p.dot(up) / depth / t);
  }
  return { width: (Math.max(...xs) - Math.min(...xs)) / 2, height: (Math.max(...ys) - Math.min(...ys)) / 2 };
};
const settle = (swing, yaw, view, seconds, fps = 60) => {
  for (let i = 0; i < Math.round(seconds * fps); i++) swing = stepCameraSwing(swing, yaw, view, 1 / fps);
  return swing;
};

test('one table drives every race view and each orientation resolves to its own row', () => {
  assert.equal(chase, RACE_CAMERA.chase);
  assert.equal(portrait, RACE_CAMERA.chasePortrait);
  assert.equal(first, RACE_CAMERA.first);
  assert.equal(raceCameraView(1, true), RACE_CAMERA.first, 'first person has one row for both orientations');
  for (const [name, row] of Object.entries(RACE_CAMERA)) for (const [key, value] of Object.entries(row))
    assert.ok(Number.isFinite(value), `${name}.${key}`);
});

test('the chase camera sits closer and lower than the old rig in both orientations', () => {
  for (const [view, old] of [[chase, OLD.landscape], [portrait, OLD.portrait]]) {
    assert.ok(rigAt(view, 0).back < old.back - 2, `back ${rigAt(view, 0).back} vs ${old.back}`);
    assert.ok(rigHeight(view, 0) < old.height - 1, `height ${rigHeight(view, 0)} vs ${old.height}`);
  }
});

test('landscape chase: the car fills about a third of the frame height and its rear bumper stays in frame', () => {
  const { back, eye: height, fov } = rigAt(chase, 0);
  const fill = frameFill(back, height, fov);
  assert.ok(fill > 0.28 && fill < 0.4, `fill ${fill.toFixed(3)}`);
  assert.ok(fill > 1.4 * frameFill(OLD.landscape.back, OLD.landscape.height, OLD.fov), 'clearly larger than before');
  const pitch = deg(Math.atan((height - chase.look) / (back + chase.ahead)));
  const bumper = deg(Math.atan(height / (back - CAR_HALF_LENGTH)));
  assert.ok(bumper < fov / 2 + pitch - 0.05 * fov, `bumper ${bumper.toFixed(1)} deg below the horizon must clear the bottom edge by 5% of the frame`);
});

test('portrait chase stays further back: the narrow horizontal FOV still holds the car, straight and sideways', () => {
  assert.ok(rigAt(portrait, 0).back > rigAt(chase, 0).back + 2);
  const { back, fov } = rigAt(portrait, 0), across = horizontalFov(fov, PHONE_PORTRAIT);
  const straight = 2 * deg(Math.atan(CAR_WIDTH / 2 / (back - CAR_HALF_LENGTH)));
  assert.ok(straight < 0.5 * across, `straight car ${straight.toFixed(1)} of ${across.toFixed(1)} deg`);
  const flank = DRIFT_YAW + Math.abs(settle(0, DRIFT_YAW, portrait, 3));
  const sideways = CAR_WIDTH * Math.cos(flank) + 2 * CAR_HALF_LENGTH * Math.sin(flank);
  assert.ok(2 * deg(Math.atan(sideways / 2 / back)) < 0.9 * across, 'a drifting car fits the portrait width');
});

test('portrait chase looks down enough to hold the car mid-frame, above the HUD readouts', () => {
  // On a 390x844 phone the altitude and speed readouts start 60% down the screen; the old rig left the car under them.
  // The dolly holds the car's size at speed, so the framing must hold from standstill to a x3 NITRO punch on the
  // strongest FOV setting (the widest the camera ever gets).
  for (const setting of [DEFAULT_FOV, STRONGEST_FOV]) for (const [name, speed, extra, share] of [['standstill', 0, 0], ['60 m/s', 60, 0], ...sprintStates(setting)]) {
    const state = rigAt(portrait, speed, extra, share), bumper = screenY(portrait, state, state.back - CAR_HALF_LENGTH, 0);
    assert.ok(bumper < 0.6, `rear bumper at ${bumper.toFixed(3)} of the height: ${name}, FOV setting ${setting}`);
    assert.ok(screenY(portrait, state, state.back, CAR_HEIGHT) > 0.42, 'the car stays in the lower half, not floating mid-sky');
    assert.ok(screenY(portrait, state, 1e6, 0) > 0.36, 'the horizon keeps the road ahead and the rings in view');
  }
});

test('classic roads: the portrait camera stays behind a car at the road edge, so a drift there fits the width', () => {
  assert.equal(chase.follow, 0.74, 'landscape keeps the lateral drift of the car across the frame');
  assert.equal(first.follow, 1);
  // The dolly keeps the car as large as at standstill, so the standstill framing is the tightest.
  for (const speed of [0, MAX_SPEED]) {
    const { back, fov } = rigAt(portrait, speed), half = back * Math.tan(horizontalFov(fov, PHONE_PORTRAIT) * Math.PI / 360);
    const flank = DRIFT_YAW + Math.abs(settle(0, DRIFT_YAW, portrait, 3));
    const sideways = CAR_WIDTH * Math.cos(flank) + 2 * CAR_HALF_LENGTH * Math.sin(flank);
    const reach = (1 - portrait.follow) * ROAD_LIMIT + sideways / 2;
    assert.ok(reach < 0.75 * half, `car reaches ${reach.toFixed(2)} m of a ${half.toFixed(2)} m half-width at ${speed} m/s`);
  }
});

// The old rig pulled back with speed (0.012 m per m/s, +0.9 m sprint, +1 m punch) on top of the wider FOV: in landscape the
// car shrank to about 72% of its standstill size at 88 m/s cruise, 57% in a held sprint and 52% at NITRO top speed.
test('dolly zoom: the chase car keeps its screen size from cruise to NITRO top speed while the background widens', () => {
  assert.equal(typeof rig.rigLook, 'function', 'the dolly also re-aims the camera so the framing holds');
  for (const [view, aspect] of [[chase, 1440 / 900], [portrait, PHONE_PORTRAIT]]) for (const setting of [DEFAULT_FOV, STRONGEST_FOV]) {
    const cruise = carOnScreen(view, rigAt(view, MAX_SPEED), aspect);
    for (const [name, speed, extra, share] of [['standstill', 0, 0], ...sprintStates(setting)]) {
      const car = carOnScreen(view, rigAt(view, speed, extra, share), aspect);
      for (const side of ['width', 'height']) {
        const ratio = car[side] / cruise[side];
        assert.ok(ratio > 0.9 && ratio < 1.1, `${view === chase ? 'landscape' : 'portrait'} ${name}, FOV setting ${setting}: car ${side} ${(ratio * 100).toFixed(1)}% of cruise`);
      }
    }
  }
  for (const view of [chase, portrait]) {
    assert.ok(rigFov(view, MAX_SPEED) - rigFov(view, 0) >= 3, 'speed still widens the FOV');
    assert.ok(rigFov(view, TOP) <= 80, 'no fisheye before the sprint is added');
    const cruise = rigAt(view, MAX_SPEED), nitro = rigAt(view, TOP, sprintFov(DEFAULT_FOV, 1, 1));
    assert.ok(nitro.fov - cruise.fov >= 12, `NITRO widens the background ${(nitro.fov - cruise.fov).toFixed(1)} deg past cruise`);
    assert.ok(cruise.back < rigAt(view, 0).back && nitro.back < cruise.back, 'a wider FOV dollies the camera in, never out');
    for (let fov = view.fov; fov < 110; fov += 0.5) assert.ok(rigBack(view, fov) - rigBack(view, fov + 0.5) < 0.1, 'continuous: no step');
  }
  for (const fov of [first.fov, 80, 110]) {
    assert.equal(rigBack(first, fov), first.back, 'first person never moves its eye');
    assert.equal(rig.rigLook(first, fov), first.look);
  }
  assert.ok(rigFov(first, MAX_SPEED) > rigFov(first, 0));
});

// Trap (2026-11-14): the landscape nozzles sat at row 0.80 with 19.5% of the frame under them, so the exhaust left the
// bottom edge after 1.35 m. A sprint lowers the look-at height (the eye stays put): the car keeps its size.
const NOZZLE_Y = 0.64, NOZZLE_Z = 2.39; // src/aero-vfx.js REAR_PORTS
const heldShare = (nitro, speed, reducedMotion = false) => {
  const sprint = createSprintVfx(); let frame;
  for (let i = 0; i < 80; i++) frame = sprint.update({ phase: 'racing', nitro, boost: !nitro, speed, cap: 110, dt: 0.05, enabled: true, quality: 'high', reducedMotion });
  return frame.fov;
};
const nozzleRow = (view, speed, share, setting = DEFAULT_FOV) => {
  const state = rigAt(view, speed, sprintFov(setting, share), share);
  return screenY(view, state, state.back - NOZZLE_Z, NOZZLE_Y);
};

test('sprint re-aim: a held NITRO/BOOST lifts the landscape nozzles off the bottom edge without moving the eye', () => {
  assert.deepEqual([chase.sprintLook, portrait.sprintLook, first.sprintLook], [3.5, 0, 0]);
  const nitro = nozzleRow(chase, TOP, 1), boostShare = heldShare(false, MAX_SPEED);
  assert.ok(nitro <= 0.75 && 1 - nitro >= 0.24, `NITRO nozzle row ${nitro.toFixed(3)}`);
  assert.ok(boostShare > 0.6 && boostShare < 0.7, `held BOOST share ${boostShare}`);
  assert.ok(nozzleRow(chase, MAX_SPEED, boostShare) <= 0.77, 'a held BOOST re-aims by its real share');
  assert.ok(Math.abs(nozzleRow(chase, 0, 0) - 0.804) < 0.005 && Math.abs(nozzleRow(chase, MAX_SPEED, 0) - 0.803) < 0.005, 'standstill and cruise keep their rows');
  assert.equal(rigBack.length, 2, 'the eye distance takes no sprint share');
  for (const setting of [DEFAULT_FOV, STRONGEST_FOV]) for (const [name, speed, extra, share] of sprintStates(setting)) {
    const state = rigAt(chase, speed, extra, share);
    assert.ok(screenY(chase, state, 1e6, 0) >= 0.4, `the road ahead stays in view: ${name}, FOV setting ${setting}`);
    assert.ok(screenY(chase, state, state.back - CAR_HALF_LENGTH, 0) <= 0.92, `the bumper never sinks: ${name}`);
  }
  const fov = rigFov(chase, TOP) + sprintFov(DEFAULT_FOV, 1);
  assert.equal(rig.rigLook(chase, fov, 0), rig.rigLook(chase, fov));
  assert.equal(rig.rigLook(chase, fov, NITRO_CHAIN_LIFT.at(-1)), rig.rigLook(chase, fov, 1), 'a x3 chain clamps at one share');
  assert.ok(rig.rigLook(chase, fov, 1) < rig.rigLook(chase, fov), 'a full share lowers the look-at height');
  for (const bad of [NaN, -1]) assert.equal(rig.rigLook(chase, fov, bad), rig.rigLook(chase, fov));
  for (const view of [portrait, first]) assert.equal(rig.rigLook(view, fov, 1), rig.rigLook(view, fov), 'portrait and first person do not re-aim');
  assert.equal(heldShare(true, TOP, true), 0, 'Reduced Motion feeds a share of 0');
});

test('the dolly never brings the chase eye into the car, even at the widest FOV the settings allow', () => {
  const lift = NITRO_CHAIN_LIFT.at(-1);
  for (const view of [chase, portrait]) {
    const widest = rigAt(view, TOP, sprintFov(STRONGEST_FOV, lift, lift));
    assert.ok(widest.back - CAR_HALF_LENGTH >= 1.8, `eye ${(widest.back - CAR_HALF_LENGTH).toFixed(2)} m behind the rear bumper at ${widest.fov.toFixed(1)} deg`);
    assert.ok(widest.eye >= CAR_HEIGHT + 1, 'and above the roof');
    assert.equal(rigBack(view, 1000), rigBack(view, 170), 'bounded for any FOV');
    assert.equal(rigBack(view, NaN), rigBack(view, view.fov), 'bad input keeps the standstill distance');
    assert.equal(rigBack(view, 10), rigBack(view, view.fov), 'a narrower FOV (impact pinch) never pulls back');
  }
});

test('FLY lifts the chase camera so the road under the car stays in view', () => {
  for (const view of [chase, portrait]) {
    assert.ok(rigHeight(view, 8) > rigHeight(view, 0) + 1);
    assert.ok(rigHeight(view, 4) >= rigHeight(view, 1), 'monotonic');
    assert.equal(rigHeight(view, 200), rigHeight(view, 20), 'bounded');
  }
  assert.equal(rigHeight(first, 8), rigHeight(first, 0));
});

test('a drift swings the camera to the outside so the flank shows, with lag', () => {
  for (const yaw of [DRIFT_YAW, -DRIFT_YAW]) {
    const early = settle(0, yaw, chase, 0.1), held = settle(0, yaw, chase, 3);
    assert.equal(Math.sign(held), -Math.sign(yaw), 'the camera orbits against the car yaw');
    assert.ok(Math.abs(early) < 0.5 * Math.abs(held), 'the camera lags the car');
    assert.ok(deg(Math.abs(yaw) + Math.abs(held)) > 33, `flank angle ${deg(Math.abs(yaw) + Math.abs(held)).toFixed(1)} deg`);
    assert.ok(deg(Math.abs(held)) < 20, 'the road ahead stays in frame');
  }
  assert.ok(Math.abs(settle(0, DRIFT_YAW, portrait, 3)) < Math.abs(settle(0, DRIFT_YAW, chase, 3)), 'portrait swings less');
  assert.equal(settle(0, DRIFT_YAW, first, 3), 0, 'first person looks down the road, not sideways');
  assert.equal(stepCameraSwing(0, 0, chase, 1 / 60), 0);
});

test('the camera returns to centre shortly after the drift, slower than it swung out', () => {
  const held = settle(0, DRIFT_YAW, chase, 3);
  assert.ok(Math.abs(settle(held, 0, chase, 1.5)) < 0.05 * Math.abs(held), 'settled within 1.5 s');
  const out = Math.abs(settle(0, DRIFT_YAW, chase, 0.2)) / Math.abs(held);
  const back = 1 - Math.abs(settle(held, 0, chase, 0.2)) / Math.abs(held);
  assert.ok(back < out, 'return is gentler than the swing');
});

test('the swing is frame-rate independent and survives bad input', () => {
  const at = fps => settle(0, DRIFT_YAW, chase, 0.5, fps);
  assert.ok(Math.abs(at(30) - at(60)) < 1e-9 && Math.abs(at(120) - at(60)) < 1e-9);
  for (const bad of [NaN, Infinity, -1]) assert.equal(stepCameraSwing(0.1, DRIFT_YAW, chase, bad), 0.1, `dt ${bad}`);
  assert.equal(stepCameraSwing(0.1, NaN, chase, 1 / 60), 0.1);
});

test('first person sits at a seated eye height over the nose, not on the roof or inside the cabin', () => {
  const eye = rigHeight(first, 0), ahead = -rigBack(first, 0);
  assert.ok(eye < OLD.firstHeight - 0.4 && eye >= 0.9 && eye <= CAR_HEIGHT + 0.05, `eye ${eye}`);
  assert.ok(ahead >= WINDSCREEN_BASE + 0.3, `eye ${ahead} m ahead: in front of the windscreen, or the cabin shell cuts across the view`);
  // A sunlit bonnet in frame blooms into a white wash over the lower half of a phone screen: keep it under the bottom edge.
  const nose = deg(Math.atan((eye - NOSE_TOP) / (NOSE_TIP - ahead)));
  assert.ok(ahead < CAR_HALF_LENGTH, 'still on the car, so the eye never pokes into a car it is about to touch');
  assert.ok(nose > rigFov(first, MAX_SPEED + NITRO_CAP_BONUS) / 2 + 5, `the nose sits ${nose.toFixed(1)} deg below the horizon, outside the frame`);
});

// A NITRO/BOOST used to shake the camera at 8.4 Hz for as long as it lasted (±0.14° on the default setting, ±1.25° on
// the strongest): speed now reads through the FOV, the pull-back and the lens, and the shake is only the speed tremble.
test('shake: first person trembles with speed; the chase stays calm and a NITRO/BOOST adds no sustained shake', () => {
  const top = MAX_SPEED + NITRO_CAP_BONUS;
  assert.equal(rigShake.length, 3, 'view, speed, setting: the sprint strength is not an input any more');
  assert.equal(rigShake(first, 0, 0.15), 0);
  assert.ok(rigShake(first, MAX_SPEED, 0.15) > rigShake(first, MAX_SPEED / 2, 0.15));
  for (const view of [chase, portrait]) assert.equal(rigShake(view, top, 1), 0);
  assert.equal(rigShake(first, top, 0), 0, 'the Camera shake setting at 0 turns it off');
  assert.ok(rigShake(first, top, 1) < 0.03, 'under 2 degrees even on the strongest setting');
  assert.ok(rigShake(first, top, 0.15) < 0.006, 'subtle on the default setting');
  assert.equal(rigShake(first, NaN, NaN), 0);
});

// 0.135 degrees on the default setting (the first sprint-pulse tune) was too faint to read as an ignition; 0.51 degrees on
// the old 0.15 default still read as flat, so the default is 0.2 (0.68 degrees).
test('Camera shake defaults to 0.2: the strongest default whose full-sprint rumble stays under 4 cm', () => {
  assert.equal(DEFAULT_SHAKE, 0.2);
});

test('NITRO/BOOST ignition: one felt, low-frequency kick that dies out', () => {
  assert.equal(typeof rig.rigKick, 'function', 'the ignition kick lives in the rig module');
  for (const view of [chase, portrait, first]) for (const setting of [DEFAULT_SHAKE, 0.3, 1]) {
    const samples = Array.from({ length: 121 }, (_, i) => rig.rigKick(view, i / 240, setting)); // 0 to 0.5 s
    const peak = Math.max(...samples.map(Math.abs));
    assert.equal(samples[0], 0, 'starts from rest: nothing pops on the ignition frame');
    assert.ok(deg(peak) >= (setting === DEFAULT_SHAKE ? 0.6 : 0.1) && deg(peak) <= 0.9, `setting ${setting} peaks at ${deg(peak).toFixed(3)} degrees`);
    assert.ok(samples.slice(84).every(value => value === 0), 'over within 0.35 s');
    const live = samples.slice(1, 60), flips = live.filter((value, i) => i > 0 && value * live[i - 1] < 0).length;
    assert.ok(flips <= 2, `${flips} direction changes: a 4 to 6 Hz jolt, not a buzz`);
    const rebound = Math.max(...samples.slice(samples.findIndex((value, i) => i > 0 && value <= 0)).map(Math.abs));
    assert.ok(rebound < peak / 2, 'each swing is under half of the one before');
  }
  assert.equal(rig.rigKick(chase, 0.05, 0), 0, 'the Camera shake setting at 0 turns it off');
  for (const age of [NaN, -1, Infinity]) assert.equal(rig.rigKick(chase, age, 1), 0);
  assert.equal(rig.rigKick(chase, 0.05, NaN), 0);
});

// A player pickup reuses the ignition kick at its tier's share (pickup-feedback.ts): a can is a 20% nudge, through the same
// Camera shake setting and the same KICK_LIMIT, never a second shake.
test('a player pickup pushes the camera with a share of the ignition kick, through the Camera shake setting', () => {
  const peak = (setting, pickup, ignition = Infinity) => Math.max(...Array.from({ length: 121 }, (_, i) => Math.abs(rig.rigKick(chase, ignition, setting, pickup, 10 + i / 240))));
  for (const view of [chase, portrait, first]) {
    const full = Math.max(...Array.from({ length: 121 }, (_, i) => Math.abs(rig.rigKick(view, i / 240, DEFAULT_SHAKE))));
    const can = Math.max(...Array.from({ length: 121 }, (_, i) => Math.abs(rig.rigKick(view, Infinity, DEFAULT_SHAKE, { tier: 'can', time: 10 }, 10 + i / 240))));
    assert.ok(Math.abs(can / full - PICKUP_KICK_SHARE.can) < 0.01, `can peak ${(can / full).toFixed(3)} of the ignition kick`);
  }
  const can = { tier: 'can', time: 10 };
  assert.ok(peak(DEFAULT_SHAKE, { tier: 'tank', time: 10 }) > peak(DEFAULT_SHAKE, can), 'tank pushes harder than a can');
  assert.equal(peak(DEFAULT_SHAKE, { tier: 'cell', time: 10 }), 0, 'cells (dense reward lines) do not push');
  assert.equal(peak(0, can), 0, 'the Camera shake setting at 0 turns it off');
  assert.equal(peak(DEFAULT_SHAKE, null), 0, 'no pickup, no push');
  assert.equal(rig.rigKick(chase, Infinity, DEFAULT_SHAKE, can, 10 + 0.36), 0, 'over within 0.35 s');
  assert.equal(rig.rigKick(chase, Infinity, DEFAULT_SHAKE, can, 9.9), 0, 'nothing before the take');
  // an overcharge taken right on an ignition still stays inside the one limit
  const both = Array.from({ length: 121 }, (_, i) => Math.abs(rig.rigKick(first, i / 240, 1, { tier: 'overcharge', time: 10 }, 10 + i / 240)));
  assert.ok(Math.max(...both) <= 0.021 + 1e-12, 'stacked kicks stay under KICK_LIMIT');
  assert.match(readFileSync(new URL('../src/world.js', import.meta.url), 'utf8'), /rigKick\(view, sprintFrame\.kick, shakeSetting, car\.pickup, race\.elapsed\)/);
});

// Road rumble replaces nothing: the sustained rotational shake stays gone. A translation moves near things (car, road) a
// few cm and leaves the horizon where it is, so it reads as tyres on asphalt, not as the 8.4 Hz judder.
test('road rumble: a small smooth translation that grows with speed and the sprint, never a rotation', () => {
  assert.equal(typeof rig.rigRumble, 'function', 'the rumble lives in the rig module');
  const out = new Vector3(), dt = 1 / 240;
  const trace = (view, speed, sprint, setting) => Array.from({ length: 6 / dt }, (_, i) => rig.rigRumble(view, speed, sprint, setting, i * dt, out).clone());
  const peak = samples => Math.max(...samples.map(v => v.length()));
  const cruise = trace(chase, MAX_SPEED, 0, DEFAULT_SHAKE), sprint = trace(chase, TOP, 1, DEFAULT_SHAKE);
  assert.ok(sprint.every(v => v.z === 0), 'camera-local x/y only: it never moves towards the car');
  assert.ok(peak(cruise) >= 0.008 && peak(cruise) <= 0.03, `cruise rumble ${peak(cruise).toFixed(4)} m on the default setting`);
  assert.ok(peak(sprint) >= 1.4 * peak(cruise) && peak(sprint) <= 0.04, `sprint rumble ${peak(sprint).toFixed(4)} m: more, still a few cm`);
  const near = rigAt(chase, TOP, sprintFov(DEFAULT_FOV, 1)).back - CAR_HALF_LENGTH;
  assert.ok(deg(Math.atan(peak(sprint) / near)) < 0.75, 'the car moves well under a degree');
  assert.ok(deg(Math.atan(peak(sprint) / 1000)) < 0.01, 'the horizon stays put');
  for (const view of [chase, portrait]) assert.ok(peak(trace(view, TOP, 1, 1)) <= 0.05, 'capped at 5 cm on the strongest setting');
  // Mostly 1-3 Hz: an 8.4 Hz shake of the same size moves 2 pi 8.4 = 53 x its amplitude per second.
  for (const samples of [cruise, sprint]) {
    const speedMax = Math.max(...samples.slice(1).map((v, i) => v.distanceTo(samples[i]) / dt));
    assert.ok(speedMax < 35 * peak(samples), `peak rate ${(speedMax / peak(samples)).toFixed(1)} x amplitude per second`);
  }
  assert.ok(peak(trace(chase, MAX_SPEED / 2, 0, DEFAULT_SHAKE)) < 0.5 * peak(cruise), 'grows with speed');
  assert.equal(peak(trace(chase, 0, 1, 1)), 0, 'standing still');
  assert.equal(peak(trace(chase, TOP, 1, 0)), 0, 'the Camera shake setting at 0 turns it off');
  assert.equal(peak(trace(first, TOP, 1, 1)), 0, 'first person keeps its own speed tremble only');
  assert.equal(rig.rigRumble(chase, NaN, NaN, NaN, NaN, out).length(), 0);
});

// A low-quality phone frame is ~290-390 rows tall: the default cruise rumble (2.2 cm at 7.6 m) moves the car under one
// row there, which only shimmers at the edges. rumbleFloor is one row at the car's distance; the rumble never drops below
// it while the Camera shake setting is on, and the sprint share and the 5 cm cap still apply on top.
test('road rumble: at least one rendered row of motion on a low-resolution frame', () => {
  assert.equal(typeof rig.rumbleFloor, 'function', 'the pixel floor lives in the rig module');
  const row = rig.rumbleFloor(7.6, 57, 292); // low tier x 0.75 adaptive scale on a 390-px-tall landscape phone
  assert.ok(Math.abs(row - 2 * 7.6 * Math.tan(28.5 * Math.PI / 180) / 292) < 1e-9, `one row is ${row.toFixed(4)} m`);
  assert.ok(rig.rumbleFloor(7.6, 57, 2160) < row / 7, 'a 4K-tall frame needs far less');
  for (const bad of [[NaN, 57, 292], [7.6, 57, 0], [7.6, NaN, 292], [-1, 57, 292]]) assert.equal(rig.rumbleFloor(...bad), 0);
  const out = new Vector3(), peak = (view, speed, sprint, setting, floor) =>
    Math.max(...Array.from({ length: 6 * 240 }, (_, i) => rig.rigRumble(view, speed, sprint, setting, i / 240, out, floor).length()));
  const plain = peak(chase, MAX_SPEED, 0, DEFAULT_SHAKE, 0), floored = peak(chase, MAX_SPEED, 0, DEFAULT_SHAKE, row);
  assert.ok(plain < row, `without the floor the cruise rumble (${plain.toFixed(4)} m) is under one row (${row.toFixed(4)} m)`);
  assert.ok(floored >= 0.85 * row, `with it the cruise rumble reaches ${floored.toFixed(4)} m`);
  assert.ok(peak(chase, TOP, 1, DEFAULT_SHAKE, row) > 1.4 * floored, 'a sprint still adds on top of the floor');
  assert.ok(peak(chase, TOP, 1, 1, 1) <= 0.05, 'the 5 cm cap still holds');
  assert.equal(peak(chase, TOP, 1, 0, row), 0, 'the Camera shake setting at 0 still turns it off');
  assert.equal(peak(first, TOP, 1, 1, row), 0, 'first person still has no rumble');
  assert.ok(peak(chase, MAX_SPEED / 2, 0, DEFAULT_SHAKE, row) < 0.5 * floored, 'still grows with speed');
});

// The 17 Hz tyre buzz needs more than 2 x 17 frames a second: at 30 fps it folds back to a 13 Hz wobble, at 24 fps a 7 Hz
// one, which reads as a frame-pacing bug. Below 42.5 fps (2.5 samples per buzz cycle) the buzz is dropped.
test('road rumble: the tyre buzz is dropped when the frame rate cannot carry it', () => {
  const out = new Vector3(), y = (dt, t) => rig.rigRumble(chase, MAX_SPEED, 0, DEFAULT_SHAKE, t, out, 0, dt).y;
  const times = Array.from({ length: 300 }, (_, i) => i / 300);
  const buzz = dt => Math.max(...times.map(t => Math.abs(y(dt, t) - y(1 / 30, t))));
  assert.ok(buzz(1 / 60) > 0.001, `60 fps keeps the buzz (${buzz(1 / 60).toFixed(4)} m)`);
  assert.equal(buzz(1 / 120), buzz(1 / 60), '120 fps keeps the same buzz');
  assert.equal(buzz(1 / 24), 0, '24 fps drops it like 30 fps');
  assert.ok(Math.max(...times.map(t => Math.abs(y(0, t) - y(1 / 60, t)))) === 0, 'an unknown frame time (0, paused) keeps it');
});

// world.js used to add the hit / touchdown shake to desiredCamera, before the 1 - e^(-7 dt) lerp: that low-pass kept about
// 11% of a 9.7 Hz shake, so a 0.27 m hit moved the view ~5 cm (mostly slow drift) and a 0.3 m landing dip ~11 cm.
// rigJolt is applied after lookAt like the rumble, scaled by the Camera shake setting, and dies with the event.
test('hit and touchdown jolt: a short shake applied after the camera lerp', () => {
  assert.equal(typeof rig.rigJolt, 'function', 'the jolt lives in the rig module');
  const out = new Vector3(), dt = 1 / 240, span = Array.from({ length: 240 }, (_, i) => i * dt);
  const trace = (view, impact, landing, setting) => span.map(t => rig.rigJolt(view, impact, landing, setting, 10 + t, out).clone());
  const peak = (samples, axis) => Math.max(...samples.map(v => Math.abs(v[axis])));
  for (const view of [chase, portrait, first]) {
    const hit = trace(view, 1, 0, DEFAULT_SHAKE), land = trace(view, 0, 1, DEFAULT_SHAKE);
    assert.ok(hit.every(v => v.z === 0) && land.every(v => v.z === 0), 'camera-local x/y only');
    assert.ok(peak(hit, 'x') >= 0.08 && peak(hit, 'x') <= 0.12, `a full hit shakes ${peak(hit, 'x').toFixed(3)} m sideways`);
    assert.ok(peak(hit, 'y') >= 0.04, `and ${peak(hit, 'y').toFixed(3)} m vertically`);
    assert.ok(peak(land, 'y') >= 0.06 && peak(land, 'x') === 0, `a full landing thumps ${peak(land, 'y').toFixed(3)} m vertically only`);
    const flips = hit.slice(1).filter((v, i) => v.x * hit[i].x < 0).length;
    assert.ok(flips >= 10, `${flips} direction changes in a second: a shake, not a drift`);
    assert.ok(peak(trace(view, 0.5, 0, DEFAULT_SHAKE), 'x') < 0.6 * peak(hit, 'x'), 'scales with the hit');
    assert.ok(peak(trace(view, 1, 1, 1), 'x') <= 0.2 && peak(trace(view, 1, 1, 1), 'y') <= 0.2, 'capped at 20 cm');
    assert.ok(peak(trace(view, 1, 0, 0.3), 'x') > peak(hit, 'x'), 'a stronger setting jolts harder');
    assert.equal(peak(trace(view, 1, 1, 0), 'x') + peak(trace(view, 1, 1, 0), 'y'), 0, 'the Camera shake setting at 0 turns it off');
    assert.equal(peak(trace(view, 0, 0, 1), 'x') + peak(trace(view, 0, 0, 1), 'y'), 0, 'nothing without an event');
  }
  assert.equal(rig.rigJolt(chase, NaN, NaN, NaN, NaN, out).length(), 0);
});

test('world.js takes its race camera numbers from the table', () => {
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  for (const name of ['raceCameraView', 'rigBack', 'rigLook', 'rigHeight', 'rigFov', 'rigShake', 'rigKick', 'rigRumble', 'rigJolt', 'rumbleFloor', 'stepCameraSwing'])
    assert.ok(world.includes(`${name}(`), `world.js calls ${name}`);
  assert.match(world, /rigLook\(view, chaseFov, sprintFrame\.fov\)/, 'the sprint share re-aims the chase camera');
  assert.ok(!/time \* 61|time \* 47/.test(world), 'no hit / landing shake added to desiredCamera before the lerp');
  assert.ok(world.indexOf('rigJolt(') > world.indexOf('camera.lookAt(smoothLook)'), 'the jolt is added after lookAt');
  assert.ok(!/speedBack|sprintBack|punchBack/.test(world + readFileSync(new URL('../src/race-camera.ts', import.meta.url), 'utf8')), 'no pull-back left');
  // The rumble is added after lookAt (a translation: the view does not turn) and taken off before the next lerp, so it
  // never feeds the smoothed camera position.
  const sub = world.indexOf('camera.position.sub(rumble)'), lerp = world.indexOf('camera.position.lerp(desiredCamera');
  assert.ok(sub > -1 && sub < lerp, 'the last rumble is removed before the lerp');
  assert.ok(world.indexOf('rigRumble(') > world.indexOf('camera.lookAt(smoothLook)'), 'the rumble is added after lookAt');
  assert.ok(!/portrait \? 14\.5 : 12\.5|57 \+ visualCar\.speed/.test(world), 'the old inline offsets and FOV are gone');
  assert.ok(!/time \* 65|boostStrength \* \(visual\.enabled \? 0\.22|rigShake\([^)]*boostStrength/.test(world),
    'no sprint shake outside the rig: the 10 Hz ignition sway, the world-Z push and the sustained boost shake are gone');
});

test('steep airborne chase look-ahead is bounded vertically without forcing a flat horizon', () => {
  const eye = new Vector3(-1.03, 10.48, 9.55), car = new Vector3(0, 8.61, 4.15);
  const look = new Vector3(-2.4, 27.5, -24);
  const view = new PerspectiveCamera(60, 844 / 390, .1, 3000);
  view.position.copy(eye);
  const cameraY = () => {
    view.lookAt(look); view.updateMatrixWorld();
    return car.clone().project(view).y;
  };
  assert.ok(cameraY() < -1, 'fixture must begin with the driver missing below the screen');
  rig.frameAirborneChasePitch(eye, look, car, 57);
  assert.ok(cameraY() > -.66 && cameraY() < -.19, 'approach reads ahead with the airborne car in frame');
  assert.deepEqual([look.x, look.z], [-2.4, -24], 'no lateral aim or look-ahead distance change');
  const normal = new Vector3(0, 4.7, -24), unchanged = normal.clone();
  rig.frameAirborneChasePitch(eye, normal, car, 57);
  assert.deepEqual(normal.toArray(), unchanged.toArray(), 'readable frames need no pitch correction');
});

test('the same graph chase guard keeps the driver away from a narrow screen edge', () => {
  const eye = new Vector3(-1.4, 9.25, 13.5), car = new Vector3(0, 8.61, 3);
  const look = new Vector3(-2.45, 15.8, -23);
  const view = new PerspectiveCamera(64, 390 / 844, .1, 3000);
  view.position.copy(eye);
  const cameraX = () => {
    view.lookAt(look); view.updateMatrixWorld();
    return car.clone().project(view).x;
  };
  assert.ok(cameraX() > .4, 'the fixture originally crowds the right edge');
  rig.frameGraphChaseVisibility(eye, look, car, view.aspect, 61);
  assert.ok(Math.abs(cameraX()) < .24);
  assert.deepEqual(view.position.toArray(), eye.toArray());
  const world = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  const sightline = world.match(/const frostbiteLandingFrame\s*=[\s\S]*?(?=\s*carBank\s*=)/)?.[0] ?? '';
  assert.match(sightline, /if\s*\(\(race\.course\s*\|\|\s*frostbiteLandingFrame\)\s*&&\s*!first\s*&&\s*!preview\s*&&\s*!photoView\s*&&\s*race\.phase\s*!==\s*'finished'\)/);
  assert.match(sightline, /if\s*\(race\.course\)\s*\{\s*preserveGraphChaseRadius\([^;]+;\s*frameGraphChaseVisibility\(camera\.position,\s*chaseAim,\s*player\.position/);
  assert.match(sightline, /else\s*\{\s*frameChaseSightline\(camera\.position/, 'classic landing uses the separate shared sightline guard');
  assert.doesNotMatch(world, /canyon-air-crossing/, 'framing belongs to the shared rig, not a shortcut view');
});

test('graph chase smoothing cannot shorten the ordinary eye radius on a rapidly changing route', () => {
  const car = new Vector3(.5, 1.9, 2), eye = new Vector3(.5, 1.96, 6.26);
  const rigEye = new Vector3(.51, 5.1, 8.4);
  const direction = eye.clone().sub(car).normalize();
  rig.preserveGraphChaseRadius(eye, car, rigEye);
  assert.ok(Math.abs(eye.distanceTo(car) - rigEye.distanceTo(car)) < 1e-8);
  assert.ok(direction.distanceTo(eye.clone().sub(car).normalize()) < 1e-8, 'no snap to a new bearing');
  const normal = new Vector3(.5, 6.9, 11), unchanged = normal.clone();
  rig.preserveGraphChaseRadius(normal,car,rigEye);
  assert.deepEqual(normal.toArray(), unchanged.toArray());
});
