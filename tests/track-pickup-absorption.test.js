import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene, Vector3 } from 'three';
import { PICKUP_SIZES } from '../src/pickup-art.js';
import { useFlightTankPickupCap } from '../src/pickup-chase-visibility.ts';
import { absorbingPickupScale, createPickupCollectVfx } from '../src/pickup-collect-vfx.js';

function absorbingTrackScale(trackId, tier, { endless = false, cross = 0, ahead = 4.1667, altitude = 0, reducedMotion = false, station = 7927 } = {}) {
  const scene = new Scene(), pose = new Group(), marker = new Group();
  scene.add(pose);
  const vfx = createPickupCollectVfx(scene, pose, null);
  const distance = station, event = { distance, x: 0, altitude: 0, tier };
  const scales = [];
  try {
    assert.equal(vfx.spawn(tier, event, { follow: true, markerTime: 90.15 }), true);
    vfx.drawAbsorbing(marker, { add(kind, matrix) {
      assert.equal(kind, tier);
      scales.push(new Vector3().setFromMatrixScale(matrix).x / PICKUP_SIZES[kind]);
    } }, { trackId, endless, distance: distance + ahead, enabled: true, pose, reducedMotion,
      car: { x: cross, altitude } }, 1 / 60);
    assert.equal(scales.length, reducedMotion ? 0 : 1);
    return scales[0];
  } finally { vfx.dispose(); }
}

test('Sky Spiral retains the close collected CAN cap without changing TANK or OVERCHARGE', () => {
  const regularCan = absorbingTrackScale('canyon', 'can');
  assert.ok(regularCan > .85);
  assert.ok(Math.abs(absorbingTrackScale('spiral', 'can') - .055) < 1e-7);
  assert.equal(absorbingTrackScale('spiral', 'can', { endless: true }), regularCan);
  assert.equal(absorbingTrackScale('spiral', 'can', { cross: 2.8 }), regularCan);
  assert.equal(absorbingTrackScale('spiral', 'can', { ahead: 12 }), regularCan);
  for (const tier of ['tank', 'overcharge']) {
    assert.equal(absorbingTrackScale('spiral', tier), absorbingTrackScale('canyon', tier));
  }
});

test('Sky Spiral limits the collected CELL at the early chase without changing unqualified states', () => {
  const close = { station: 564, ahead: 8.7333333333 };
  const normal = absorbingTrackScale('canyon', 'cell', close);
  assert.ok(normal > .85);
  assert.ok(Math.abs(absorbingTrackScale('spiral', 'cell', close) - .055) < 1e-7);
  for (const condition of [{ endless: true }, { cross: 2.8 }, { ahead: 12 }, { altitude: 2.1 }]) {
    assert.equal(absorbingTrackScale('spiral', 'cell', { ...close, ...condition }), normal);
  }
  assert.equal(absorbingTrackScale('spiral', 'cell', { ...close, reducedMotion: true }), undefined);
  assert.equal(absorbingTrackScale('coastal', 'cell', close), normal);
});

test('Neon adds a near-view cap only for the collected CELL on a finite route', () => {
  const regularCell = absorbingTrackScale('canyon', 'cell');
  assert.ok(regularCell > .85);
  assert.ok(Math.abs(absorbingTrackScale('neon', 'cell') - .055) < 1e-7);
  assert.equal(absorbingTrackScale('neon', 'cell', { endless: true }), regularCell);
  assert.equal(absorbingTrackScale('neon', 'cell', { ahead: 12 }), regularCell);
  assert.equal(absorbingTrackScale('neon', 'cell', { cross: 2.8 }), regularCell);
  for (const tier of ['can', 'tank', 'overcharge']) {
    assert.equal(absorbingTrackScale('neon', tier), absorbingTrackScale('canyon', tier));
  }
});

test('existing collection caps still clear Cosmic, Tokyo, and tank presentation', () => {
  assert.equal(absorbingPickupScale(.82, 'cell', false, true, 4, 0, 0), .055);
  assert.equal(absorbingPickupScale(.82, 'tank', true, false, 4, 0, 0), .115);
  assert.equal(absorbingPickupScale(.82, 'tank', false, false, 4, 0, 0, true), .045);
  assert.equal(absorbingPickupScale(.82, 'cell', false, false, 4, 0, 0, false, true), .055);
});

test('Coast first collected flight TANK clears the chase without broadening existing rules', () => {
  const car = { distance: 2451.0908333333678, x: -7.4978124133, altitude: 6.0197222222 };
  const event = { distance: 2450, x: -7.5, altitude: 6, tier: 'tank' };
  const draw = (trackId, {endless = false, inShortcut = true, quality = 'high',
    reducedMotion = false, taken = true, tier = event.tier, altitude = event.altitude} = {}) => {
    const scene = new Scene(), pose = new Group(), marker = new Group(), scales = [];
    const pickup = { ...event, altitude, tier, taken };
    scene.add(pose);
    const vfx = createPickupCollectVfx(scene, pose, null);
    try {
      if (pickup.taken) assert.equal(vfx.spawn(tier, pickup, {follow: true, markerTime: 29.1833333, quality}), true);
      vfx.drawAbsorbing(marker, {add(kind, matrix) {
        assert.equal(kind, tier);
        scales.push(new Vector3().setFromMatrixScale(matrix).x / PICKUP_SIZES[kind]);
      }}, {trackId, endless, quality, reducedMotion, enabled: true, distance: car.distance, car, pose,
        clearFlightTank: useFlightTankPickupCap(trackId, endless, inShortcut, quality)}, 1 / 60);
      assert.deepEqual(pickup, {...event, altitude, tier, taken});
      return scales;
    } finally { vfx.dispose(); }
  };
  const regular = draw('canyon');
  assert.equal(regular.length, 1);
  assert.ok(regular[0] > .85);
  for (const trackId of ['coastal', 'volcanic-crown'])
    for (const quality of ['high', 'low'])
      assert.ok(Math.abs(draw(trackId, {quality})[0] - .045) < 1e-7);
  for (const opts of [{inShortcut:false}, {endless:true}, {quality:'low'}, {altitude:0}, {tier:'cell'}])
    assert.deepEqual(draw('coast', opts), draw('canyon', opts));
  assert.deepEqual(draw('coast', {taken:false}), []);
  assert.deepEqual(draw('coast', {reducedMotion:true}), []);
  for (const quality of ['high', 'medium'])
    assert.ok(Math.abs(draw('coast', {quality})[0] - .045) < 1e-7, quality);
});
