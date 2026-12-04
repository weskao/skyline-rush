import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { drawnMarkers } from '../src/marker-pool.js';
import { animatePickup, pickupPulse, PICKUP_SIZES } from '../src/pickup-art.js';
import { createPickupMarkers } from '../src/pickup-markers.js';
import { pickupVisibilityCaps } from '../src/pickup-visibility.js';
import { PICKUP_GLOW, PICKUP_TIERS, plainGeometry } from '../src/pickup-models.ts';

const tiers = ['cell', 'can', 'tank', 'overcharge'];
// What pickup-models.ts hands over once the four GLBs are parsed.
function loadedModels() {
  const model = { released: 0, geometries: {}, materials: {}, release() { model.released++; } };
  for (const tier of tiers) {
    model.geometries[tier] = new THREE.BoxGeometry();
    model.materials[tier] = new THREE.MeshStandardMaterial();
    model.materials[tier].userData.glow = PICKUP_GLOW;
  }
  return model;
}
function drawOne(markers, tier, time, still) {
  const marker = new THREE.Object3D(), item = { tier, distance: 40, altitude: 2 };
  markers.pool.begin();
  markers.place(marker, item, time, still);
  marker.updateMatrix();
  markers.pool.add(tier, marker.matrix);
  markers.pool.end();
  markers.end();
  return marker;
}

test('shared tier list matches the pickup art', () => assert.deepEqual([...PICKUP_TIERS], tiers));

test('one renderer poses the model and its halo exactly like the shared pickup animation', () => {
  const markers = createPickupMarkers(4);
  const [pool, aura] = markers.objects;
  assert.equal(pool.name, 'Nitro pickups');
  assert.ok(aura.isInstancedMesh && aura.count >= 1 && aura.instanceColor, 'the halo program is warmed by a parked instance');
  for (const still of [false, true]) {
    assert.equal(markers.frame(3, still, true), false, 'no models were requested, so nothing is ever swapped');
    const marker = drawOne(markers, 'tank', 3, still), expected = new THREE.Object3D();
    animatePickup(expected, { tier: 'tank', distance: 40, altitude: 2 }, 3, still);
    assert.deepEqual(marker.matrix.elements, expected.updateMatrix() ?? expected.matrix.elements);
    assert.equal(drawnMarkers(pool).length, 1);
    assert.equal(pool.getObjectByName('tank').material.emissiveIntensity, .35 * pickupPulse('tank', 3, still), 'glow pulse');
    const halo = new THREE.Matrix4(), at = new THREE.Vector3(), scale = new THREE.Vector3(), tint = new THREE.Color();
    aura.getMatrixAt(0, halo);
    halo.decompose(at, new THREE.Quaternion(), scale);
    aura.getColorAt(0, tint);
    assert.ok(aura.visible && aura.count === 1);
    assert.ok(at.distanceTo(marker.position) < 1e-5, 'the halo sits on the animated pickup'); // instance matrices are float32
    assert.ok(scale.x > PICKUP_SIZES.tank * 1.5 && scale.x <= PICKUP_SIZES.tank * 1.7 + 1e-5, 'wider than the model, never a wash over the road');
    assert.ok(tint.r > tint.b, 'in the tier accent (gold)');
  }
  markers.frame(4, false, true);
  markers.pool.begin(); markers.pool.end(); markers.end();
  assert.equal(aura.visible, false, 'no pickup in view, no halo draw');
  markers.dispose();
});

test('loaded models replace the stand-ins only when allowed, once, and report it for the shader warm-up', async () => {
  const models = loadedModels(), markers = createPickupMarkers(4, { models: Promise.resolve(models) });
  const pool = markers.pool.group, standIns = pool.children.map(mesh => [mesh.geometry, mesh.material]), disposed = new Set();
  for (const resource of standIns.flat()) resource.addEventListener('dispose', () => disposed.add(resource));
  await markers.ready;
  assert.equal(markers.frame(1, false, false), false, 'mid-race: the stand-ins stay, no shader compiles');
  assert.ok(pool.children.every((mesh, i) => mesh.geometry === standIns[i][0]));
  assert.equal(markers.frame(1, false, true), true, 'between races: swapped, the caller re-warms shaders');
  for (const tier of tiers) {
    const mesh = pool.getObjectByName(tier);
    assert.equal(mesh.geometry, models.geometries[tier], tier);
    assert.equal(mesh.material, models.materials[tier], tier);
    assert.equal(mesh.material.emissiveIntensity, PICKUP_GLOW * pickupPulse(tier, 1, false), tier + ' pulses around its baked glow');
  }
  assert.equal(disposed.size, standIns.flat().length, 'stand-in geometry and materials are released');
  assert.equal(markers.frame(2, false, true), false, 'only the swap frame reports');
  drawOne(markers, 'cell', 2, false);
  const shared = [...Object.values(models.geometries), ...Object.values(models.materials)];
  let sharedDisposed = 0;
  for (const resource of shared) resource.addEventListener('dispose', () => sharedDisposed++);
  markers.dispose();
  assert.equal(models.released, 1, 'the model set is handed back exactly once');
  assert.equal(sharedDisposed, 0, 'shared model geometry is never disposed by one renderer');
});

test('a failed or late model load leaves a working procedural renderer and leaks nothing', async () => {
  for (const models of [Promise.resolve(null), Promise.reject(new Error('offline'))]) {
    const markers = createPickupMarkers(2, { models });
    await markers.ready;
    assert.equal(markers.frame(1, false, true), false);
    assert.ok(markers.pool.group.children.every(mesh => mesh.material.isMeshPhysicalMaterial));
    markers.dispose();
  }
  const late = loadedModels(), markers = createPickupMarkers(2, { models: Promise.resolve(late) });
  markers.dispose(); // the track is left before the download ends
  await markers.ready;
  assert.equal(late.released, 1);
});

test('plainGeometry turns a quantized, node-scaled mesh into plain local vertices', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Int16Array([0, 0, 0, 32767, 0, 0, 0, -32767, 16384]), 3, true));
  const mesh = new THREE.Mesh(geometry), parent = new THREE.Group();
  mesh.scale.setScalar(2);
  mesh.position.set(0, 1, 0);
  parent.add(mesh);
  const plain = plainGeometry(mesh), position = plain.getAttribute('position');
  assert.ok(position.array instanceof Float32Array && !position.normalized);
  assert.deepEqual([...position.array].map(v => +v.toFixed(3)), [0, 1, 0, 2, 1, 0, 0, -1, 1]);
  assert.equal(geometry.getAttribute('position').array.constructor, Int16Array, 'the cached source mesh is untouched');
});

test('all four race pickups and halos grow at distance without moving the item or changing LOD scale', () => {
  const markers = createPickupMarkers(4, { distant: true });
  const camera = new THREE.PerspectiveCamera(58, 844 / 390, .1, 3000);
  const aura = markers.objects[1];
  try {
    for (const tier of tiers) {
      const item = Object.freeze({ tier, distance: 150, altitude: 0 });
      const draw = depth => {
        markers.frame(0, true, true, camera, 390);
        const marker = new THREE.Object3D();
        marker.position.set(1.5, .85, -depth);
        markers.place(marker, item, 0, true, camera.quaternion);
        markers.end();
        const halo = new THREE.Matrix4();
        aura.getMatrixAt(0, halo);
        assert.equal(marker.position.x, 1.5);
        assert.equal(marker.position.z, -depth);
        const shape = markers.pool.group.getObjectByName(tier).geometry;
        if (!shape.boundingBox) shape.computeBoundingBox();
        // The model's lowest point: the visibility scale lifts a ground pickup so this stays on the road.
        const base = marker.position.y + shape.boundingBox.min.y * marker.scale.y;
        return { scale: marker.scale.x, y: marker.position.y, base, halo: halo.getMaxScaleOnAxis() };
      };
      const near = draw(10), far = draw(150);
      assert.equal(near.scale, PICKUP_SIZES[tier]);
      assert.ok(far.scale > near.scale && far.scale <= near.scale * pickupVisibilityCaps(390).model);
      assert.ok(far.y >= near.y && far.halo > near.halo);
      assert.ok(Math.abs(far.base - near.base) < 1e-6, `${tier} base stays at its clearance: ${far.base} vs ${near.base}`);
      assert.ok(Math.abs(draw(149.99).scale - draw(150.01).scale) < .001);
      assert.equal(markers.key(tier, 150), tier);
      assert.equal(markers.key(tier, 151), tier + '-distant');
    }
  } finally { markers.dispose(); }
});

test('distant pickup bounds match close bounds before and after authored model swap', async () => {
  const models = loadedModels();
  // A non-identical authored asset tests real geometry rather than just matching marker.scale.
  for (const tier of tiers) models.geometries[tier].scale(1.7, 1.3, .8).translate(.05, -.2, .1);
  const markers = createPickupMarkers(4, { distant: true, models: Promise.resolve(models) });
  const check = () => {
    for (const tier of tiers) {
      const close = markers.pool.group.getObjectByName(tier).geometry;
      const far = markers.pool.group.getObjectByName(tier + '-distant').geometry;
      close.computeBoundingBox(); far.computeBoundingBox();
      assert.ok(close.boundingBox.min.distanceTo(far.boundingBox.min) < 1e-5, tier + ' lower bounds');
      assert.ok(close.boundingBox.max.distanceTo(far.boundingBox.max) < 1e-5, tier + ' upper bounds');
    }
  };
  try {
    check();
    await markers.ready;
    assert.equal(markers.frame(0, true, true), true);
    check();
  } finally {
    markers.dispose();
    for (const tier of tiers) {
      models.geometries[tier].dispose();
      models.materials[tier].dispose();
    }
  }
});

// One placement at `depth` straight ahead of `camera`; returns its scale, halo scale and halo colour.
function placeAhead(markers, camera, height, tier, depth, atmosphere) {
  markers.frame(0, true, true, camera, height, atmosphere);
  const marker = new THREE.Object3D();
  marker.position.set(0, .85, -depth);
  markers.place(marker, Object.freeze({ tier, distance: 150, altitude: 0 }), 0, true, camera?.quaternion);
  markers.end();
  const aura = markers.objects[1], color = new THREE.Color(), halo = new THREE.Matrix4();
  aura.getMatrixAt(0, halo);
  aura.getColorAt(0, color);
  return { scale: marker.scale.x, halo: halo.getMaxScaleOnAxis(), color };
}

test('a short landscape phone compensates distant pickups more than desktop', () => {
  const markers = createPickupMarkers(4, { distant: true });
  const desktop = new THREE.PerspectiveCamera(57, 1440 / 900, .1, 3000), phone = new THREE.PerspectiveCamera(57, 852 / 393, .1, 3000);
  try {
    for (const tier of tiers) {
      // Far enough that every tier is past its knee on both viewports.
      const wide = placeAhead(markers, desktop, 900, tier, 900), short = placeAhead(markers, phone, 393, tier, 900);
      assert.ok(wide.scale > PICKUP_SIZES[tier] * 1.65, tier + ' reaches past the old cap on desktop');
      assert.ok(short.scale > wide.scale && short.halo > wide.halo, tier + ' grows more on the short viewport');
    }
  } finally { markers.dispose(); }
});

test('portrait eases large pickups back mid-range and restores them before collection', () => {
  const markers = createPickupMarkers(4, { distant: true });
  const portrait = new THREE.PerspectiveCamera(61, 393 / 852, .1, 3000), landscape = new THREE.PerspectiveCamera(57, 852 / 393, .1, 3000);
  try {
    for (const tier of ['tank', 'overcharge']) {
      assert.ok(placeAhead(markers, portrait, 852, tier, 25).scale < PICKUP_SIZES[tier] * .9);
      assert.equal(placeAhead(markers, portrait, 852, tier, 10).scale, PICKUP_SIZES[tier]);
      assert.equal(placeAhead(markers, landscape, 393, tier, 25).scale, PICKUP_SIZES[tier]);
    }
    assert.equal(placeAhead(markers, portrait, 852, 'cell', 25).scale, PICKUP_SIZES.cell);
  } finally { markers.dispose(); }
});

test('race halos brighten under a dark atmosphere; the guide keeps its studio level', () => {
  const markers = createPickupMarkers(4, { distant: true });
  const camera = new THREE.PerspectiveCamera(57, 1440 / 900, .1, 3000);
  const luminance = c => c.r + c.g + c.b;
  try {
    const day = placeAhead(markers, camera, 900, 'cell', 20, new THREE.Color(.82, .88, .95));
    const night = placeAhead(markers, camera, 900, 'cell', 20, new THREE.Color(.03, .07, .13));
    const guide = placeAhead(markers, undefined, 0, 'cell', 20, new THREE.Color(.03, .07, .13));
    assert.ok(luminance(night.color) > luminance(day.color) * 1.25);
    assert.equal(luminance(guide.color), luminance(placeAhead(markers, undefined, 0, 'cell', 20).color));
  } finally { markers.dispose(); }
});
