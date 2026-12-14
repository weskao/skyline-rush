import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene, Vector3 } from 'three';
import { PICKUP_SIZES } from '../src/pickup-art.js';
import { absorbingPickupScale, createPickupCollectVfx } from '../src/pickup-collect-vfx.js';

function absorbingTrackScale(trackId, tier, { endless = false, cross = 0, ahead = 4.1667 } = {}) {
  const scene = new Scene(), pose = new Group(), marker = new Group();
  scene.add(pose);
  const vfx = createPickupCollectVfx(scene, pose, null);
  const distance = 7927, event = { distance, x: 0, altitude: 0, tier };
  const scales = [];
  try {
    assert.equal(vfx.spawn(tier, event, { follow: true, markerTime: 90.15 }), true);
    vfx.drawAbsorbing(marker, { add(kind, matrix) {
      assert.equal(kind, tier);
      scales.push(new Vector3().setFromMatrixScale(matrix).x / PICKUP_SIZES[kind]);
    } }, { trackId, endless, distance: distance + ahead, enabled: true, pose,
      car: { x: cross, altitude: 0 } }, 1 / 60);
    assert.equal(scales.length, 1);
    return scales[0];
  } finally { vfx.dispose(); }
}

test('only the already collected CAN near the finite Sky Spiral chase camera uses the new cap', () => {
  const regularCan = absorbingTrackScale('canyon', 'can');
  assert.ok(regularCan > .85);
  assert.ok(Math.abs(absorbingTrackScale('spiral', 'can') - .055) < 1e-7);
  assert.equal(absorbingTrackScale('spiral', 'can', { endless: true }), regularCan);
  assert.equal(absorbingTrackScale('spiral', 'can', { cross: 2.8 }), regularCan);
  assert.equal(absorbingTrackScale('spiral', 'can', { ahead: 12 }), regularCan);
  for (const tier of ['cell', 'tank', 'overcharge']) {
    assert.equal(absorbingTrackScale('spiral', tier), absorbingTrackScale('canyon', tier));
  }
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
