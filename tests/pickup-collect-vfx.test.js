import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPickupCollectVfx, PICKUP_COLLECTION_STYLES } from '../src/pickup-collect-vfx.js';
import { createRace } from '../src/game.js';
import { createEffects } from '../src/effects.js';
import { drawnMarkers } from '../src/marker-pool.js';
import { orange } from '../src/effects-palette.ts';

const tiers = ['cell', 'can', 'tank', 'overcharge'];

test('premium pickup collection has four increasingly expressive bounded tier designs', () => {
  assert.deepEqual(Object.keys(PICKUP_COLLECTION_STYLES), tiers);
  assert.deepEqual(tiers.filter(tier => tier !== 'can').map(tier => PICKUP_COLLECTION_STYLES[tier].rings), [2, 2, 3]);
  assert.equal(new Set(tiers.map(t => PICKUP_COLLECTION_STYLES[t].motion)).size, 4, 'one choreography per tier');
  const lives = tiers.filter(tier => tier !== 'can').map(tier => PICKUP_COLLECTION_STYLES[tier].life);
  assert.deepEqual(lives, [...lives].sort((a, b) => a - b), 'rarer tiers play longer');
  assert.ok(lives.at(-1) <= 1.1, 'even the rarest effect is over in about a second');
  assert.deepEqual(tiers.filter(tier => tier !== 'can').map(tier => PICKUP_COLLECTION_STYLES[tier].particles), [18, 30, 42]);
  assert.equal(PICKUP_COLLECTION_STYLES.overcharge.rainbow, true);
  assert.equal(PICKUP_COLLECTION_STYLES.tank.beam, false);
  assert.equal(PICKUP_COLLECTION_STYLES.overcharge.beam, true);
});

test('pool preallocates geometry, reuses capacity, animates and cleans up finite 3D VFX', () => {
  const scene = new THREE.Scene(), vfx = createPickupCollectVfx(scene);
  const group = scene.getObjectByName('Pickup collect VFX');
  assert.equal(vfx.activeCount(), 0);
  assert.deepEqual(tiers.map(tier => group.children.filter(slot => slot.userData.tier === tier).length), [2, 2, 3, 2],
    'three overlapping tanks, two slots for every other tier');
  const geometryIds = new Set();
  group.traverse(mesh => { if (mesh.geometry && !mesh.isSprite) geometryIds.add(mesh.geometry.uuid); });
  assert.ok(geometryIds.size <= 5, 'five reused geometries, including the gold halo strip');
  assert.ok(group.children.every(stage => stage.children.filter(mesh => mesh.isInstancedMesh).every(mesh => mesh.count >= 1)),
    'each instanced shader has a parked example for pre-race WebGL warmup');
  const particle = { x: 2.5, altitude: 0, distance: 250, tier: 'overcharge' };
  assert.equal(vfx.spawn('overcharge', particle), true);
  assert.equal(vfx.activeCount(), 1);
  const original = group.children.slice();
  const map = { distance: 20, center: 0, roadCenter: () => 0, quality: 'high' };
  vfx.update(.12, map);
  const active = group.children.find(s => s.visible);
  assert.equal(active.userData.tier, 'overcharge');
  assert.equal(active.position.z, -230, 'the effect moves in the same track-relative frame as the road');
  assert.ok(active.children.some(mesh => mesh.visible && mesh.isInstancedMesh && mesh.count > 0), 'shards are GPU instanced');
  assert.ok(active.children.some(mesh => mesh.visible && mesh.name.includes('beam')), 'rare reactor includes an energy beam');
  for (let i = 0; i < 10; i++) vfx.spawn('overcharge', { ...particle, distance: 251 + i });
  assert.equal(vfx.activeCount(), 2, 'active slot count is bounded even under repeated pickups');
  assert.deepEqual(group.children, original, 'no new render objects allocated on pickup');
  vfx.update(2, map);
  assert.equal(vfx.activeCount(), 0);
  vfx.reset();
  assert.ok(group.children.every(s => !s.visible));
  const resources = new Set(), releases = new Map();
  // Three.js Sprite's internal shared quad is owned by THREE, not by this VFX subsystem.
  group.traverse(obj => { if (obj.geometry && !obj.isSprite) resources.add(obj.geometry); if (obj.material) resources.add(obj.material); });
  for (const r of resources) r.addEventListener('dispose', () => releases.set(r, (releases.get(r) || 0) + 1));
  vfx.dispose();
  assert.equal(group.parent, null);
  assert.equal(releases.size, resources.size);
  assert.ok([...releases.values()].every(x => x === 1));
});

test('course-graph world point is used instead of a straight track offset', () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const item = { x: -3, distance: 400, altitude: 4, tier: 'cell', edgeId: 'shortcut' };
  vfx.spawn('cell', item);
  const requests = [];
  vfx.update(.15, { distance: 300, center: 0, quality: 'medium',
    worldPoint: (...args) => { requests.push(args); return [9, 7, -33]; } });
  const stage = vfx.group.children.find(s => s.visible);
  assert.deepEqual(stage.position.toArray(), [9, 7, -33]);
  assert.equal(requests[0][4], item, 'preserve graph edge metadata for branching tracks');
  vfx.dispose();
});

test('low quality and reduced motion keep the item identity without particle spam', () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const event = { distance: 100, x: 0, altitude: 0 };
  vfx.spawn('tank', event, { quality: 'low', reducedMotion: true });
  vfx.update(.05, { distance: 0, center: 0, roadCenter: () => 0, reducedMotion: true });
  const stage = vfx.group.children.find(s => s.visible);
  assert.equal(stage.userData.tier, 'tank');
  assert.ok(stage.children.filter(child => child.isInstancedMesh).every(mesh => mesh.count <= 2));
  assert.ok(stage.children.filter(child => child.name.includes('beam')).every(child => !child.visible));
  vfx.reset();
  assert.equal(vfx.activeCount(), 0);
  vfx.dispose();
});

test('3D pickup VFX only triggers on collected items; respawn and reset do not replay stale pickups', () => {
  globalThis.devicePixelRatio = 1;
  try {
    const scene = new THREE.Scene(), effects = createEffects(scene, () => 0);
    const race = createRace('coast');
    race.phase = 'racing'; race.player.speed = 40; race.player.distance = 0;
    race.rings = [];
    const item = { tier: 'cell', distance: 80, x: 0, altitude: 0, downUntil: 0 };
    race.pickups = [item];
    const tick = (dt = .05) => effects.update(race, dt, 0, false, false);
    tick();
    assert.equal(scene.getObjectByName('Pickup collect VFX').children.filter(c => c.visible).length, 0);
    item.taken = true; item.downUntil = 2.5; tick();
    const group = scene.getObjectByName('Pickup collect VFX');
    assert.equal(group.children.filter(c => c.visible).length, 1);
    tick();
    assert.equal(group.children.filter(c => c.visible).length, 1, 'same take does not spawn a duplicate');
    item.taken = false; race.elapsed = 3; tick(1);
    assert.equal(group.children.filter(c => c.visible).length, 0);
    item.taken = true; item.downUntil = 5.5; tick();
    assert.equal(group.children.filter(c => c.visible).length, 1, 'a new respawn take gets a new effect');
    effects.reset();
    assert.equal(group.children.filter(c => c.visible).length, 0);
    tick(0);
    assert.equal(group.children.filter(c => c.visible).length, 0);
    effects.dispose();
  } finally { delete globalThis.devicePixelRatio; }
});

// Ring and shard transforms of one running effect, in the effect's local space.
function choreography(tier, age) {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  vfx.spawn(tier, { distance: 100, x: 0, altitude: 0 });
  vfx.update(age, { distance: 0, center: 0, roadCenter: () => 0 });
  const stage = vfx.group.children.find(s => s.visible), shards = stage.children.find(mesh => mesh.isInstancedMesh);
  const rings = stage.children.filter(mesh => mesh.name.startsWith('energy shockwave') && mesh.visible);
  const matrix = new THREE.Matrix4(), shardPoints = [], values = [];
  for (let i = 0; i < shards.count; i++) {
    shards.getMatrixAt(i, matrix);
    values.push(...matrix.elements, matrix.determinant());
    shardPoints.push(new THREE.Vector3().setFromMatrixPosition(matrix));
  }
  for (const ring of rings) values.push(...ring.position.toArray(), ...ring.scale.toArray(), ring.material.opacity);
  const flash = stage.children.find(child => child.isSprite);
  values.push(flash.material.opacity, ...flash.scale.toArray(), ...flash.position.toArray());
  const result = { rings, shardPoints, values, flash, signature: rings.map(ring => [...ring.position.toArray(), ...ring.rotation.toArray().slice(0, 3)].map(v => v.toFixed(2)).join()).join('|') };
  vfx.dispose();
  return result;
}

test('each tier plays its own choreography on the shared pooled meshes', () => {
  const at = Object.fromEntries(tiers.map(tier => [tier, choreography(tier, .25)]));
  assert.equal(new Set(tiers.map(tier => at[tier].signature)).size, 4, 'no two tiers move their rings alike');
  const spread = (points, axis) => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
  assert.ok(at.cell.rings.every(ring => ring.scale.x < 2.7), 'cell: the rings contract onto the car');
  assert.ok(spread(at.tank.shardPoints, 'y') > 1 && spread(at.tank.shardPoints, 'x') < 3.2, 'tank: a tall narrow helix');
  assert.ok(new Set(at.overcharge.rings.map(ring => ring.rotation.x.toFixed(2))).size > 1, 'overcharge: rings spin on different axes');
  assert.ok(at.overcharge.shardPoints.every(p => p.y > 0), 'overcharge: nothing bursts down through the road');
});

test('every frame of every tier is finite and non-degenerate (one NaN pixel blacks out the bloom)', () => {
  for (const tier of tiers) for (let age = .01; age < PICKUP_COLLECTION_STYLES[tier].life; age += .04) {
    const { values, flash } = choreography(tier, age);
    assert.ok(values.every(Number.isFinite), `${tier} at ${age.toFixed(2)} s`);
    assert.ok(flash.material.opacity <= .9 && flash.scale.x <= 4, `${tier} flash stays bounded at ${age.toFixed(2)} s`);
  }
});

test("the player's effect rides the car; a rival's stays at the item", () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const item = { distance: 100, x: 2, altitude: 0 }, car = { distance: 130, x: -1, altitude: 0 };
  const pose = new THREE.Object3D(), frame = { distance: 130, center: 0, roadCenter: () => 0, car, pose };
  pose.position.set(-1, .4, 0);
  pose.rotation.y = .5;
  pose.updateMatrixWorld();
  vfx.spawn('can', item, { follow: true });
  vfx.spawn('tank', item, { rival: true });
  vfx.update(.1, frame);
  const stage = tier => vfx.group.children.find(s => s.visible && s.userData.tier === tier);
  assert.deepEqual(stage('can').position.toArray(), pose.position.toArray(), 'anchored on the rendered car');
  assert.ok(stage('can').quaternion.angleTo(pose.quaternion) < 1e-6, 'and turned with the rendered pose');
  assert.equal(stage('tank').position.z, 30, 'a rival cue is left where the item was');
  pose.position.x = 3;
  pose.updateMatrixWorld();
  vfx.update(.1, frame);
  assert.equal(stage('can').position.x, 3, 'it keeps following while it plays');
  vfx.update(.05, { ...frame, pose: undefined });
  assert.ok(stage('can').position.distanceTo(new THREE.Vector3(-1, .3, 0)) < 1e-9, 'without a rendered pose it follows the race state');
  vfx.dispose();
});

test('reduced motion keeps one still ring and a faint glow for every tier', () => {
  for (const tier of tiers) {
    const vfx = createPickupCollectVfx(new THREE.Scene());
    vfx.spawn(tier, { distance: 10, x: 0, altitude: 0 }, { reducedMotion: true, follow: true });
    const frame = { distance: 0, center: 0, roadCenter: () => 0, car: { distance: 0, x: 0, altitude: 0 } };
    vfx.update(.1, frame);
    const stage = vfx.group.children.find(s => s.visible), ring = () => stage.children.find(mesh => mesh.name === 'energy shockwave 0');
    const before = [...ring().scale.toArray(), ...ring().rotation.toArray().slice(0, 3)];
    vfx.update(.1, frame);
    assert.deepEqual([...ring().scale.toArray(), ...ring().rotation.toArray().slice(0, 3)], before, tier + ' ring does not move');
    assert.equal(stage.children.filter(mesh => mesh.name.startsWith('energy shockwave') && mesh.visible).length, 1, tier);
    assert.ok(stage.children.find(child => child.isSprite).material.opacity < .25, tier + ' glow stays faint');
    assert.equal(stage.children.find(mesh => mesh.isInstancedMesh).count, 0, tier + ' has no particles');
    vfx.dispose();
  }
});

test('a rival pickup on a branching course retains its original graph item for world-point placement', () => {
  globalThis.devicePixelRatio = 1;
  try {
    const scene = new THREE.Scene(), effects = createEffects(scene, () => 0);
    const race = createRace('coast');
    race.phase = 'racing'; race.player.speed = 40; race.player.distance = 0;
    race.rings = [];
    const item = { tier: 'can', distance: 80, x: 0, altitude: 0, edgeId: 'shortcut-branch' };
    race.pickups = [item];
    const accessed = [];
    const options = { worldPoint: (distance, x, y, origin, original) => {
      if (original) accessed.push(original);
      return [x, y, -(distance - origin)];
    } };
    effects.update(race, .05, 0, false, false, undefined, options);
    accessed.length = 0;
    race.elapsed = 1;
    item.downUntil = 3.5;
    race.rivals[0].lastTake = { time: race.elapsed, distance: item.distance,
      x: item.x, altitude: item.altitude, kind: item.tier };
    effects.update(race, .05, 0, false, false, undefined, options);
    assert.ok(scene.getObjectByName('Pickup collect VFX').children.some(stage => stage.visible));
    assert.ok(accessed.includes(item), 'use the authored pickup edge and branch metadata, not the generic rival cue');
    effects.dispose();
  } finally { delete globalThis.devicePixelRatio; }
});

test('a player collection leaves a short 3D pulse at the authored pickup while the other effect follows the car', () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const item = { distance: 120, x: 2, altitude: 0, edgeId: 'banked-branch' };
  const pose = new THREE.Object3D();
  pose.position.set(9, 1, -6);
  const up = [0, Math.SQRT1_2, Math.SQRT1_2];
  const frame = {
    pose, distance: 124,
    worldPoint: (s, x, y, origin, source) => {
      assert.equal(source, item);
      return [x, y, origin - s];
    },
    worldFrame: () => ({ right: [1, 0, 0], up, forward: [0, Math.SQRT1_2, -Math.SQRT1_2] }),
  };
  vfx.spawn('tank', item, { follow: true });
  vfx.update(.08, frame);
  const stage = vfx.group.children.find(s => s.visible);
  const pulse = stage.getObjectByName('Pickup contact pulse');
  assert.ok(pulse?.visible, 'the collection point has its own effect');
  const position = () => pulse.getWorldPosition(new THREE.Vector3());
  assert.ok(position().distanceTo(new THREE.Vector3(2, .08, 4)) < 1e-6);
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(pulse.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(normal.distanceTo(new THREE.Vector3(...up)) < 1e-6, 'pulse lies against the banked course');
  pose.position.set(-8, 2, -3);
  pose.rotation.y = .6;
  vfx.update(.08, { ...frame, distance: 130 });
  assert.ok(position().distanceTo(new THREE.Vector3(2, .08, 10)) < 1e-6, 'only the road origin moves the contact pulse');
  vfx.update(.3, { ...frame, distance: 130 });
  assert.ok(stage.visible && !pulse.visible, 'contact expires before the car choreography');
  vfx.dispose();
});

test('the body sweep tints every paint, including the near-white Stratosway R2', () => {
  const car = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4));
  car.userData.body = body;
  car.add(body);
  body.material.color.set('#e6e9e7'); // R2 default paint
  const vfx = createPickupCollectVfx(new THREE.Scene(), car);
  const shell = body.getObjectByName('Pickup body sweep'), { material } = shell;
  // Additive light on a light paint clips to white and the sweep vanishes; an alpha-blended tint shows on any paint.
  assert.equal(material.blending, THREE.NormalBlending);
  assert.equal(material.depthWrite, false);
  const paintLight = () => {
    vfx.reset();
    vfx.spawn('tank', { distance: 10, x: 0 }, { follow: true });
    vfx.update(.1, { pose: car });
    return material.uniforms.paintLight.value;
  };
  assert.ok(paintLight() > .95, 'a near-white paint gets the deep, stronger tint');
  body.material.color.set('#8c1010');
  assert.ok(paintLight() < .05, 'a dark paint (Crimson GT) keeps the plain tint');
  const dressed = new THREE.Mesh(body.geometry, new THREE.MeshStandardMaterial({ color: '#f4f4f4' }));
  dressed.add(shell); // the garage rig re-parents the shell onto the GLB body
  assert.ok(paintLight() > .95, 'the paint is read from whichever body carries the shell');
  vfx.dispose();
});

test('the sweep covers every painted part of a procedural car, not only its body mesh', () => {
  const car = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: '#e6e9e7' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), paint);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2, .1, .5), paint), glass = new THREE.Mesh(new THREE.BoxGeometry(1, .5, 1));
  wing.position.set(0, 1.1, 2);
  car.userData.body = body;
  car.add(body, wing, glass);
  const vfx = createPickupCollectVfx(new THREE.Scene(), car);
  const extra = wing.getObjectByName('Pickup paint sweep');
  assert.ok(extra, 'the painted wing (R2: most of the rear view) carries the sweep too');
  assert.equal(extra.material, body.getObjectByName('Pickup body sweep').material, 'one shared material, one program');
  assert.equal(extra.userData.followsBody, undefined, 'not a garage rider: a dressed GLB hides it with its procedural part');
  assert.equal(glass.children.length, 0, 'unpainted parts keep their own look');
  vfx.spawn('can', { distance: 10, x: 0 }, { follow: true });
  vfx.update(.1, { pose: car });
  assert.ok(extra.visible);
  vfx.reset();
  assert.equal(extra.visible, false);
  vfx.dispose();
  assert.equal(extra.parent, null);
});

test('a new car pickup paints its fitted shell; rival cues and reduced motion never paint the player', () => {
  const scene = new THREE.Scene();
  const car = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4));
  car.userData.body = body;
  car.add(body);
  scene.add(car);
  const vfx = createPickupCollectVfx(scene, car);
  const shell = body.getObjectByName('Pickup body sweep');
  assert.ok(shell?.userData.followsBody, 'the existing garage rig can bind this sweep to the dressed GLB body');
  const event = { distance: 80, x: 0, altitude: 0 };
  const frame = { distance: 80, pose: car };
  vfx.spawn('tank', event, { follow: true });
  vfx.update(.14, frame);
  assert.ok(shell.visible);
  assert.deepEqual(shell.material.uniforms.zRange.value.toArray(), [-2, 2]);
  const tankColor = shell.material.uniforms.primary.value.clone();
  vfx.spawn('overcharge', event, { rival: true });
  vfx.update(.03, frame);
  assert.ok(shell.material.uniforms.primary.value.equals(tankColor));
  assert.equal(vfx.group.children.find(s => s.userData.tier === 'overcharge').getObjectByName('Pickup contact pulse').visible, false);
  vfx.spawn('cell', event, { follow: true, reducedMotion: true });
  vfx.update(.03, { ...frame, reducedMotion: true });
  assert.equal(shell.visible, false);
  assert.equal(vfx.group.children.find(s => s.userData.tier === 'cell').getObjectByName('Pickup contact pulse').visible, false);

  shell.geometry = new THREE.BoxGeometry(1, 2, 8); // the garage rig swaps the shell's reference on dress
  vfx.spawn('can', event, { follow: true });
  vfx.update(.12, frame);
  assert.ok(shell.visible);
  assert.deepEqual(shell.material.uniforms.zRange.value.toArray(), [-4, 4]);
  vfx.update(.02, { ...frame, enabled: false });
  assert.equal(shell.visible, false);
  vfx.reset();
  assert.equal(vfx.activeCount(), 0);
  vfx.dispose();
  assert.equal(shell.parent, null);
});

test('enabling reduced motion during a pickup immediately leaves one faint ring', () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  vfx.spawn('overcharge', { distance: 10, x: 0 }, { follow: true });
  vfx.update(.18);
  const stage = vfx.group.children.find(s => s.visible);
  const rings = () => stage.children.filter(child => child.name.startsWith('energy shockwave') && child.visible);
  assert.equal(rings().length, 3);
  vfx.update(.02, { reducedMotion: true });
  assert.equal(rings().length, 1, 'previously active rings must hide immediately');
  assert.equal(stage.getObjectByName('Pickup contact pulse').visible, false);
  assert.equal(stage.getObjectByName('energy shards').visible, false);
  vfx.dispose();
});

test('vehicle pickup effects fit a wide, long, offset model and refit after a car swap', () => {
  const scene = new THREE.Scene(), car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4));
  body.position.y = .5;
  car.userData.body = body;
  car.add(body);
  scene.add(car);
  const vfx = createPickupCollectVfx(scene, car);
  const event = { distance: 12, x: -5 };
  const show = tier => {
    vfx.reset();
    vfx.spawn(tier, event, { follow: true });
    vfx.update(.12, { pose: car, distance: 12 });
    return vfx.group.children.find(stage => stage.visible);
  };

  car.userData.visualBounds = new THREE.Box3(new THREE.Vector3(-1, 0, -4), new THREE.Vector3(3, 2, 6));
  const flashPosition = stage => stage.getObjectByName('energy flash').getWorldPosition(new THREE.Vector3());
  const wide = show('can');
  assert.ok(flashPosition(wide).distanceTo(new THREE.Vector3(2.88, 1.24, 2.1)) < 1e-6,
    'the can flash uses the fitted absorption target');

  car.userData.visualBounds = new THREE.Box3(new THREE.Vector3(-3, 0, -2), new THREE.Vector3(-1, 1, 2));
  assert.ok(flashPosition(show('can')).distanceTo(new THREE.Vector3(-1.12, .62, .44)) < 1e-6,
    'the replacement body uses its own absorption target');

  vfx.reset();
  vfx.spawn('can', event, { rival: true });
  vfx.update(.12, { pose: car, distance: 12 });
  assert.equal(flashPosition(vfx.group.children.find(stage => stage.visible)).x, -5,
    'the rival effect stays at the item');
  vfx.dispose();
});

test('the body sweep travels in vehicle coordinates even for a rotated nested body mesh', () => {
  const scene = new THREE.Scene(), car = new THREE.Group(), mount = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 2));
  mount.position.set(1, 3, 5);
  mount.rotation.y = Math.PI / 2;
  mount.scale.set(2, 1, .5);
  mount.add(body);
  car.add(mount);
  car.position.set(21, 7, 43);
  car.rotation.y = -.6;
  car.userData.body = body;
  scene.add(car);
  const vfx = createPickupCollectVfx(scene, car);
  vfx.spawn('cell', { distance: 10, x: 0 }, { follow: true });
  vfx.update(.1, { pose: car });
  const shell = body.getObjectByName('Pickup body sweep');
  const { vehicleInverse, zRange, yRange } = shell.material.uniforms;
  assert.ok(vehicleInverse, 'shader maps each drawn mesh (modelMatrix) into the vehicle frame');
  const nose = new THREE.Vector3(3, 1, 0).applyMatrix4(shell.matrixWorld).applyMatrix4(vehicleInverse.value);
  assert.ok(nose.distanceTo(new THREE.Vector3(1, 4, -1)) < 1e-6);
  assert.ok(zRange.value.distanceTo(new THREE.Vector2(-1, 11)) < 1e-6);
  assert.ok(yRange.value.distanceTo(new THREE.Vector2(2, 4)) < 1e-6);
  vfx.dispose();
});

test('tank gold hoops rise together with the road normal even when the fitted car pitches and rolls', () => {
  const scene = new THREE.Scene(), car = new THREE.Object3D();
  car.userData.visualBounds = new THREE.Box3(new THREE.Vector3(-2, .1, -3), new THREE.Vector3(2, 1.6, 4));
  car.rotation.set(.34, .41, -.47);
  scene.add(car);
  const vfx = createPickupCollectVfx(scene, car);
  const roadNormal = new THREE.Vector3(.18, 1, .1).normalize();
  vfx.spawn('tank', { distance: 10, x: 0 }, { follow: true });
  vfx.update(.27, { pose: car, roadNormal });
  const stage = vfx.group.children.find(group => group.visible);
  const rings = stage.children.filter(mesh => mesh.name.startsWith('energy shockwave') && mesh.visible);
  assert.equal(rings.length, 2, 'two staggered gold hoops');
  for (const ring of rings) {
    ring.updateWorldMatrix(true, false);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(ring.matrixWorld);
    assert.ok(Math.abs(normal.dot(roadNormal)) > .99999, 'the hoop is parallel to the road');
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quaternion).projectOnPlane(roadNormal).normalize();
    const longAxis = new THREE.Vector3(0, 1, 0).transformDirection(ring.matrixWorld);
    assert.ok(Math.abs(longAxis.dot(back)) > .99999, 'the oval is aligned to the car heading');
    assert.ok(new THREE.Vector3().setFromMatrixColumn(ring.matrixWorld, 1).length() > 3, 'the hoop fits the long car');
  }
  const firstHeight = rings[0].getWorldPosition(new THREE.Vector3()).dot(roadNormal);
  vfx.update(.14, { pose: car, roadNormal });
  assert.ok(rings[0].getWorldPosition(new THREE.Vector3()).dot(roadNormal) > firstHeight);
  vfx.dispose();
});

test('the race draws each collected pickup model shrinking toward the car and retires it before respawn', () => {
  globalThis.devicePixelRatio = 1;
  try {
    const scene = new THREE.Scene(), pose = new THREE.Object3D();
    scene.add(pose);
    const effects = createEffects(scene, () => 0);
    const race = createRace('coast');
    race.phase = 'racing'; race.rings = []; race.traffic = [];
    race.player.distance = 20;
    race.pickups = tiers.map(tier => ({ tier, distance: 24, x: 1.4, altitude: 0 }));
    const tick = dt => effects.update(race, dt, 0, false, false, [pose]);
    const shown = () => drawnMarkers(scene.getObjectByName('Nitro pickups'));
    tick(.01);
    const idle = shown();
    for (const pickup of race.pickups) { pickup.taken = true; pickup.downUntil = 3; }
    tick(.08);
    const absorbing = shown();
    assert.equal(absorbing.length, 4, 'all four models have their own collection transition');
    absorbing.forEach((model, i) => {
      assert.ok(model.scale.x < idle[i].scale.x);
      assert.ok(model.position.distanceTo(pose.position) < idle[i].position.distanceTo(pose.position));
    });
    tick(.25);
    assert.equal(shown().length, 0, 'collected models are gone once the transfer completes');
    effects.dispose();
  } finally { delete globalThis.devicePixelRatio; }
});

test('rapid repeated tank takes keep a separate fading pair for all three pickups', () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const spawn = distance => vfx.spawn('tank', { distance, x: 0 }, { follow: true });
  spawn(1);
  vfx.update(.3);
  spawn(2);
  vfx.update(.3);
  spawn(3);
  vfx.update(.09);
  assert.equal(vfx.activeCount(), 3);
  vfx.update(.3);
  assert.equal(vfx.activeCount(), 2, 'the oldest tank expires without cutting the newer ones');
  vfx.dispose();
});

test('the cell keeps its body streaks and overcharge keeps its iridescent gyro tubes', () => {
  const scene = new THREE.Scene(), car = new THREE.Object3D(), camera = new THREE.PerspectiveCamera();
  scene.add(car);
  camera.position.set(4, 6, 9);
  const vfx = createPickupCollectVfx(scene, car, camera);
  for (const tier of ['cell', 'can', 'overcharge']) vfx.spawn(tier, { distance: 10, x: 0 }, { follow: true });
  vfx.update(.20, { pose: car });
  const stage = tier => vfx.group.children.find(group => group.visible && group.userData.tier === tier);
  const streak = stage('cell').getObjectByName('Pickup body streaks');
  assert.ok(streak?.visible);
  const z = streak.geometry.attributes.position.array.filter((_, index) => index % 3 === 2);
  assert.ok(Math.max(...z) < 2.5 && Math.min(...z) < 0, 'blue current travels over the body');
  assert.equal(stage('can').getObjectByName('Pickup body streaks')?.visible ?? false, false);
  const ring = stage('overcharge').getObjectByName('energy shockwave 0');
  assert.ok(ring.material.uniforms?.prism.value > .5, 'gyro tubes have a traveling prism highlight');
  assert.ok(Math.abs(ring.rotation.x - (-Math.PI / 2 + .2 * 1.6)) < 1e-8, 'the original pitch direction is preserved');
  assert.ok(Math.abs(ring.rotation.z - .2 * 2.4) < 1e-8, 'the original roll direction is preserved');
  vfx.dispose();
});

test('tank renders the approved gold tube and soft halo on both hoops instead of a solid column', () => {
  for (const quality of ['high', 'medium', 'low']) {
    const scene = new THREE.Scene(), car = new THREE.Group();
    car.userData.visualBounds = new THREE.Box3(new THREE.Vector3(-2, 0, -3), new THREE.Vector3(2, 1.6, 4));
    scene.add(car);
    const vfx = createPickupCollectVfx(scene, car);
    vfx.spawn('tank', { distance: 10, x: 0 }, { follow: true, quality });
    vfx.update(.25, { pose: car });
    const stage = vfx.group.children.find(slot => slot.visible);
    assert.equal(stage.getObjectByName('energy beam').visible, false, 'the old solid gold column must not compete with the hoops');
    const glow = stage.getObjectByName('Pickup tank ground glow');
    assert.ok(glow?.visible && glow.material.opacity > 0, 'a soft glow lights the underside');
    const rings = stage.children.filter(mesh => mesh.name.startsWith('energy shockwave') && mesh.visible);
    assert.equal(rings.length, 2, quality + ' keeps both signature hoops');
    for (const ring of rings) {
      assert.ok(ring.material.uniforms.tubeWidth.value > .065, 'world-unit tube thickness is independent of vehicle dimensions');
      assert.ok(ring.getObjectByName('Pickup tank halo')?.visible, 'a separate soft ribbon gives the core a feathered edge');
    }
    vfx.update(.3, { pose: car });
    assert.equal(glow.visible, false, 'the soft base fades before the last hoop');
    vfx.dispose();
  }
});

test('a can collects into one small flash with a bounded cluster that contracts and fades in .27 s', () => {
  const scene = new THREE.Scene(), pose = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  scene.add(pose);
  const vfx = createPickupCollectVfx(scene, pose, camera);
  const frame = { pose, distance: 100, center: 0, roadCenter: () => 0, enabled: true };
  const event = { tier: 'can', distance: 100, x: 2, altitude: 0 };
  for (const [quality, count] of [['high', 8], ['medium', 5], ['low', 2]]) {
    vfx.spawn('can', event, { follow: true, markerTime: 0, quality });
    const markers = [];
    const draw = () => vfx.drawAbsorbing(new THREE.Object3D(), {
      add: (_tier, matrix) => markers.push(matrix.clone()),
    }, frame, 0);
    draw();
    vfx.update(.16, frame);
    draw();
    assert.equal(markers.length, 2, 'can is still absorbed at .16 s');
    const at = new THREE.Vector3(1.08, .87, .42);
    const position = matrix => new THREE.Vector3().setFromMatrixPosition(matrix);
    assert.ok(markers[1].getMaxScaleOnAxis() < markers[0].getMaxScaleOnAxis() * .15);
    assert.ok(position(markers[1]).distanceTo(at) < position(markers[0]).distanceTo(at));
    const can = vfx.group.children.find(stage => stage.visible);
    const flash = can.getObjectByName('energy flash'), sparks = can.getObjectByName('energy shards');
    assert.equal(flash.material.opacity, 0, 'wait for the model to reach the body');
    assert.ok(sparks.visible && sparks.count === count, 'embers fly in with the can');
    vfx.update(.03, frame); draw();
    assert.equal(markers.length, 2, 'the marker is gone when the flash starts');
    assert.ok(flash.material.opacity > .5 && flash.scale.x <= 1.3);
    assert.ok(flash.getWorldPosition(new THREE.Vector3()).distanceTo(at) < 1e-6);
    assert.equal(sparks.count, count);
    assert.ok(!can.getObjectByName('Pickup contact pulse').visible);
    assert.ok(!can.getObjectByName('Pickup body streaks')?.visible);
    assert.ok(!can.children.some(mesh => mesh.name.startsWith('energy shockwave') && mesh.visible));
    const sparkReach = () => {
      const matrix = new THREE.Matrix4();
      return Math.max(...Array.from({ length: sparks.count }, (_, i) => {
        sparks.getMatrixAt(i, matrix);
        return position(matrix).length();
      }));
    };
    const reach = sparkReach();
    assert.ok(reach <= 1, 'no spark begins far from the point of contact');
    const opacity = sparks.material.opacity;
    vfx.update(.20, frame);
    assert.ok(sparkReach() < reach * .55, 'sparks gather into the contact point');
    assert.equal(flash.material.opacity, 0, 'one flash, with no second peak');
    assert.ok(sparks.material.opacity < opacity * .25);
    vfx.update(.09, frame);
    assert.equal(vfx.activeCount(), 0, 'the complete spark cluster expires by .30 s after absorption');
  }
  vfx.dispose();
});

// The embers ride the car: the world here is car-relative (worldPoint z = origin - s), so at 90 m/s the item itself
// slides 1.5 m back per frame. Embers anchored to it would trail behind; in vehicle space they fly into the body.
test('can embers fly from the can into the car in vehicle space and end at the absorption point', () => {
  const scene = new THREE.Scene(), pose = new THREE.Group();
  scene.add(pose);
  const vfx = createPickupCollectVfx(scene, pose, new THREE.PerspectiveCamera());
  const event = { tier: 'can', distance: 104, x: -1.5, altitude: 0 };
  const frame = { pose, distance: 100, enabled: true, worldPoint: (s, x, y, origin) => [x, y, origin - s] };
  const can = new THREE.Vector3(-1.5, .85, -4), at = new THREE.Vector3(1.08, .87, .42);
  vfx.spawn('can', event, { follow: true, markerTime: 0 });
  const stage = vfx.group.children.find(child => child.visible), sparks = stage.getObjectByName('energy shards');
  const embers = () => {
    sparks.updateMatrixWorld(true);
    const matrix = new THREE.Matrix4();
    return Array.from({ length: sparks.count }, (_, i) => {
      sparks.getMatrixAt(i, matrix);
      return new THREE.Vector3().setFromMatrixPosition(matrix).applyMatrix4(sparks.matrixWorld);
    });
  };
  vfx.update(1 / 120, frame);
  assert.equal(sparks.count, 8, 'embers fly while the can is absorbed');
  assert.ok(embers().every(p => p.distanceTo(can) < .45), 'every ember starts at the can');
  const start = can.distanceTo(at);
  for (let t = 1 / 120; t < .155; t += 1 / 60) {
    frame.distance += 1.5;
    vfx.update(1 / 60, frame);
    assert.ok(embers().every(p => p.distanceTo(at) <= start + .45), 'no ember falls behind the car');
  }
  assert.ok(Math.max(...embers().map(p => p.distanceTo(at))) < .2, 'all embers are in the body by .15 s');
  vfx.update(.03, frame);
  assert.ok(stage.getObjectByName('energy flash').material.opacity > .5, 'they end in the contact flash');
  vfx.dispose();
});

// The can's collection sparks shared the crash burst's orange (effects-palette.ts), so a take read as a hit. Can sparks are a
// warm white-yellow; only the flash's rim stays orange. Crash orange and the other tiers keep their colours.
test('can collection sparks are warm white-yellow with an orange rim, apart from the crash orange', () => {
  // hex and material colours are judged as authored (sRGB); texture bytes and the HDR palette are read raw
  const hsl = color => color.isColor && color.raw ? color.getHSL({}) : new THREE.Color(color).getHSL({}, THREE.SRGBColorSpace);
  const warmWhite = (color, what) => {
    const { h, s, l } = hsl(color);
    assert.ok(h * 360 >= 40 && h * 360 <= 60 && l >= .8, `${what} is warm white-yellow (h ${(h * 360).toFixed(0)}, l ${l.toFixed(2)})`);
  };
  assert.deepEqual(orange, [2.5, .85, .15], 'the crash burst keeps its orange');
  const crashHue = new THREE.Color(...orange).getHSL({}).h * 360;
  assert.deepEqual(['cell', 'tank', 'overcharge'].map(tier => PICKUP_COLLECTION_STYLES[tier].color), [0x40d9ff, 0xffd34e, 0xef81ff]);
  warmWhite(PICKUP_COLLECTION_STYLES.can.color, 'the can style');
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const stage = vfx.group.children.find(child => child.userData.tier === 'can');
  const flash = stage.getObjectByName('energy flash').material, shards = stage.getObjectByName('energy shards').material;
  warmWhite(shards.color, 'the embers');
  warmWhite(stage.getObjectByName('Pickup contact pulse').material.uniforms.secondary.value, 'the body sweep');
  const { image: { data, width } } = flash.map, texel = (x, y) => {
    const at = (y * width + x) * 4;
    return Object.assign(new THREE.Color(data[at] / 255 * flash.color.r, data[at + 1] / 255 * flash.color.g, data[at + 2] / 255 * flash.color.b), { raw: true });
  };
  const mid = width >> 1;
  warmWhite(texel(mid, mid), 'the flash core');
  let rim = mid;
  while (rim < width - 1 && data[(mid * width + rim + 1) * 4 + 3] > 8) rim++; // last visible texel on the centre row
  const edge = hsl(texel(rim, mid)).h * 360;
  assert.ok(edge < 38 && Math.abs(edge - crashHue) < 15, `the flash rim is orange (h ${edge.toFixed(0)})`);
  const cellFlash = vfx.group.children.find(child => child.userData.tier === 'cell').getObjectByName('energy flash').material;
  assert.notEqual(cellFlash.map, flash.map, 'other tiers keep the plain white glow');
  vfx.dispose();
});

test('two cans keep their own flashes through a mixed pickup, and Reduced Motion keeps a still cue', () => {
  const vfx = createPickupCollectVfx(new THREE.Scene());
  const event = { distance: 100, x: 0 };
  const can = () => vfx.group.children.filter(stage => stage.visible && stage.userData.tier === 'can');
  const flashes = () => can().map(stage => stage.getObjectByName('energy flash').material.opacity);
  vfx.spawn('can', event, { follow: true, markerTime: 0 });
  vfx.update(.09);
  vfx.spawn('can', { ...event, distance: 108 }, { follow: true, markerTime: 0 });
  vfx.update(.10);
  assert.ok(flashes()[0] > .5);
  assert.equal(flashes()[1], 0);
  vfx.spawn('tank', event, { follow: true });
  vfx.update(.09);
  assert.ok(flashes()[1] > .5, 'the second can flashes even when a tank has taken over the body sweep');
  const tank = vfx.group.children.find(stage => stage.visible && stage.userData.tier === 'tank');
  vfx.update(.20);
  assert.equal(tank.children.filter(mesh => mesh.name.startsWith('energy shockwave') && mesh.visible).length, 2);
  assert.equal(can().length, 1, 'the older can expires independently');
  vfx.update(.09);
  assert.equal(can().length, 0);
  assert.ok(tank.visible);

  vfx.spawn('can', event, { follow: true, markerTime: 0, reducedMotion: true });
  vfx.update(.04);
  const stage = can()[0];
  assert.ok(flashes()[0] > 0 && flashes()[0] < .25);
  const ring = stage.getObjectByName('energy shockwave 0');
  assert.ok(ring.visible);
  ring.updateMatrix();
  const pose = ring.matrix.clone();
  vfx.update(.10); ring.updateMatrix();
  assert.ok(ring.matrix.equals(pose));
  assert.equal(stage.getObjectByName('energy shards').visible, false);
  assert.equal(stage.getObjectByName('Pickup contact pulse').visible, false);
  vfx.dispose();
});

test('a can never emits road debris at cruising or sprint speed, even alongside a different pickup', () => {
  globalThis.devicePixelRatio = 1;
  try {
    for (const speed of [30, 90]) {
      const scene = new THREE.Scene(), effects = createEffects(scene, () => 0), race = createRace('coast');
      race.phase = 'racing'; race.player.speed = speed; race.pickups = []; race.rings = [];
      const tick = () => effects.update(race, .05, 0, false, false);
      const add = tier => race.pickups.push({ tier, x: 0, distance: 8, altitude: 0, taken: true, downUntil: 3 });
      const alphas = scene.children.find(object => object.isPoints).geometry.attributes.alpha.array;
      tick(); add('can'); tick(); add('can'); tick();
      assert.equal(alphas.filter(alpha => alpha > 0).length, 0, `no road debris at ${speed} m/s`);
      add('cell'); tick();
      assert.equal(alphas.filter(alpha => alpha > 0).length, 32, 'the cell still emits its normal debris');
      effects.dispose();
    }
  } finally { delete globalThis.devicePixelRatio; }
});

test('verified finite tracks shrink the collected model below a sixth of its usual size through the chase sightline',()=>{
  globalThis.devicePixelRatio=1;
  try{
    const sample=(track,endless=false)=>{
      const scene=new THREE.Scene(), pose=new THREE.Object3D();
      scene.add(pose);
      const effects=createEffects(scene,()=>0), race=createRace(track);
      race.phase='racing';race.endless=endless;race.rings=[];race.player.distance=20;
      race.pickups=[{tier:'can',distance:16,x:0,altitude:0}];
      const tick=dt=>effects.update(race,dt,0,false,false,[pose]);
      tick(.01);
      Object.assign(race.pickups[0],{taken:true,downUntil:3});
      tick(.083);
      const [model]=drawnMarkers(scene.getObjectByName('Nitro pickups'));
      effects.dispose();
      return model;
    };
    const coast=sample('coast'), canyon=sample('canyon'), aurora=sample('aurora'), endless=sample('canyon',true);
    assert.ok(canyon.scale.x>0&&canyon.scale.x<=coast.scale.x / 6);
    assert.deepEqual(canyon.position.toArray(),coast.position.toArray(),'absorbing path unchanged');
    assert.equal(aurora.scale.x,canyon.scale.x,'Aurora uses the same sightline protection');
    assert.equal(sample('alpine').scale.x,canyon.scale.x,'Alpine uses the same sightline protection');
    const cosmic=sample('cosmic');
    assert.ok(cosmic.scale.x>0&&cosmic.scale.x<canyon.scale.x,'Cosmic uses the stricter close-absorption cap');
    assert.deepEqual(cosmic.position.toArray(),coast.position.toArray(),'the stricter cap does not move the absorption path');
    assert.equal(sample('cosmic',true).scale.x,coast.scale.x,'Cosmic Endless retains the standard absorption');
    const taipei=sample('taipei');
    assert.ok(taipei.scale.x>0&&taipei.scale.x<=coast.scale.x/6,'Taipei keeps its collected can below the chase sightline');
    assert.deepEqual(taipei.position.toArray(),coast.position.toArray(),'Taipei keeps the same absorption trajectory');
    assert.equal(sample('taipei',true).scale.x,coast.scale.x,'Taipei Endless retains the standard absorption');
    assert.equal(sample('coastal').scale.x,canyon.scale.x,'Coastal Horizon uses the same sightline protection without changing Coast');
    for(const id of ['monsoon-ruins','frostbite-canyon','dune-tempest','skyfall-archipelago','volcanic-crown','stormline-megacity'])assert.equal(sample(id).scale.x,canyon.scale.x,id+' keeps pickups below the rear chase sightline');
    assert.equal(endless.scale.x,coast.scale.x,'legacy Canyon Endless behavior unchanged');
  }finally{delete globalThis.devicePixelRatio;}
});

test('Monsoon tank scales down only in the last metres of the same flight lane and immediately after the take',()=>{
  globalThis.devicePixelRatio=1;
  try{
    const sample=(track,distance,x=0,altitude=6,cleared=false,endless=false)=>{
      const scene=new THREE.Scene(), pose=new THREE.Object3D(), race=createRace(track), effects=createEffects(scene,()=>0);
      scene.add(pose); race.phase='racing';race.endless=endless;race.rings=[];
      Object.assign(race.player,{distance:20,x:0,altitude:6});
      race.pickups=[{tier:'tank',distance,x,altitude}];
      const tick=()=>effects.update(race,.016,0,false,false,[pose]);
      tick();
      if(cleared){Object.assign(race.pickups[0],{taken:true,downUntil:3});tick();}
      const [m]=drawnMarkers(scene.getObjectByName('Nitro pickups'));
      effects.dispose();
      return m;
    };
    const near=sample('monsoon-ruins',20.3), normal=sample('canyon',20.3);
    assert.ok(near.scale.x<normal.scale.x*.25);
    assert.deepEqual(near.position.toArray(),normal.position.toArray());
    assert.equal(sample('monsoon-ruins',28).scale.x,sample('canyon',28).scale.x);
    assert.equal(sample('monsoon-ruins',20.3,5).scale.x,sample('canyon',20.3,5).scale.x);
    assert.equal(sample('monsoon-ruins',20.3,0,0).scale.x,sample('canyon',20.3,0,0).scale.x);
    assert.equal(sample('monsoon-ruins',20.3,0,6,false,true).scale.x,normal.scale.x);
    const taken=sample('monsoon-ruins',18,0,6,true), takenNormal=sample('canyon',18,0,6,true);
    assert.ok(taken.scale.x<takenNormal.scale.x*.23);
    assert.deepEqual(taken.position.toArray(),takenNormal.position.toArray());
  }finally{delete globalThis.devicePixelRatio;}
});


test('finite Coast, Coastal Horizon and Volcanic flights shrink collected tanks without touching approach cues',()=>{
  globalThis.devicePixelRatio=1;
  try {
    const sample=(track,inShortcut=true,endless=false,taken=true,shift=0,quality='medium',coastPose=false)=>{
      const scene=new THREE.Scene(),pose=new THREE.Object3D(),race=createRace(track);
      scene.add(pose);
      const effects=createEffects(scene,()=>0);
      race.phase='racing';race.endless=endless;race.rings=[];
      const station=coastPose?2450:4500, lane=coastPose?-7.5:7.5;
      Object.assign(race.player,{distance:taken?(coastPose?2451.0908333333678:4503.813333333):station-2,
        x:coastPose?-7.4978124132860735:7.4993,altitude:coastPose?6.019722222222247:6.0183,inShortcut});
      const item={tier:'tank',distance:station,x:lane+shift,altitude:6};
      race.pickups=[item];
      const tick=dt=>effects.update(race,dt,0,false,false,[pose],{quality});
      tick(.016);
      if(taken){Object.assign(item,{taken:true,downUntil:55.65});tick(5/60);}
      const [model]=drawnMarkers(scene.getObjectByName('Nitro pickups'));
      effects.dispose();return model;
    };
    const air=sample('coastal'),ground=sample('coastal',false);
    assert.ok(air.scale.x>0&&air.scale.x<=ground.scale.x*.41,'collected tank clears the camera during finite Coastal flight');
    assert.deepEqual(air.position.toArray(),ground.position.toArray(),'the absorption path is identical');
    assert.equal(sample('coastal',true,false,false).scale.x,sample('coastal',false,false,false).scale.x);
    assert.equal(sample('coastal',true,true).scale.x,sample('coastal',false,true).scale.x);
    assert.equal(sample('coastal',true,false,true,4).scale.x,sample('coastal',false,false,true,4).scale.x);
    const lava='volcanic-crown', lavaAir=sample(lava), lavaGround=sample(lava,false);
    assert.ok(lavaAir.scale.x>0&&lavaAir.scale.x<=lavaGround.scale.x*.41,
      'collected airborne Volcanic tank clears the chase camera');
    assert.deepEqual(lavaAir.position.toArray(),lavaGround.position.toArray());
    assert.equal(sample(lava,true,false,false).scale.x,sample(lava,false,false,false).scale.x);
    assert.equal(sample(lava,true,true).scale.x,sample(lava,false,true).scale.x);
    assert.equal(sample(lava,true,false,true,4).scale.x,sample(lava,false,false,true,4).scale.x);
    const coast=(inShortcut=true,endless=false,taken=true,shift=0,quality='medium')=>
      sample('coast',inShortcut,endless,taken,shift,quality,true);
    for(const quality of ['high','medium','low']){
      // Neon has only a CELL-specific collection cap; its TANK is a genuine unchanged control.
      const regular=sample('neon',true,false,true,0,quality,true);
      assert.equal(regular.scale.x,sample('neon',false,false,true,0,quality,true).scale.x);
      const air=coast(true,false,true,0,quality), ground=coast(false,false,true,0,quality);
      assert.equal(ground.scale.x,regular.scale.x);
      assert.deepEqual(air.position.toArray(),ground.position.toArray(),'Coast absorption path is unchanged');
      if(quality==='low')assert.equal(air.scale.x,regular.scale.x,'Low keeps the stock follow model');
      else assert.ok(Math.abs(air.scale.x-.99*.045)<1e-7&&air.scale.x<regular.scale.x*.1,
        quality+' applies the verified close flight TANK cap');
      assert.equal(coast(true,false,false,0,quality).scale.x,coast(false,false,false,0,quality).scale.x,
        'approach marker unchanged');
      assert.equal(coast(true,true,true,0,quality).scale.x,regular.scale.x,'Endless unchanged');
      assert.equal(coast(true,false,true,4,quality).scale.x,coast(false,false,true,4,quality).scale.x,
        'outside the chase corridor unchanged');
    }
  }finally{delete globalThis.devicePixelRatio;}
});


test('verified airborne shortcuts omit only the displaced pickup contact pulse',()=>{
  globalThis.devicePixelRatio=1;
  try {
    const sample=({track='coastal',altitude=6,inShortcut=true,endless=false,tier='tank'}={})=>{
      const scene=new THREE.Scene(),pose=new THREE.Object3D(),race=createRace(track);
      const effects=createEffects(scene,()=>0);
      scene.add(pose);
      race.phase='racing';race.endless=endless;race.rings=[];
      Object.assign(race.player,{distance:4503.81,x:7.5,altitude:altitude+.0183,inShortcut});
      const item={tier,distance:4500,x:7.5,altitude};race.pickups=[item];
      const tick=dt=>effects.update(race,dt,0,false,false,[pose],{quality:'medium'});
      tick(.016);Object.assign(item,{taken:true,downUntil:55.65});tick(5/60);
      const active=scene.getObjectByName('Pickup collect VFX').children.find(o=>o.visible&&o.userData.tier===tier);
      assert.ok(active);
      const seen=name=>active.getObjectByName(name)?.visible??false;
      const evidence={pulse:seen('Pickup contact pulse'),ring:seen('energy shockwave 0'),groundGlow:seen('Pickup tank ground glow'),shards:seen('energy shards')};
      effects.dispose();
      return evidence;
    };
    const flight=sample(),ground=sample({inShortcut:false});
    assert.equal(flight.pulse,false,'no floating ground contact decal at the collected airborne marker');
    assert.equal(ground.pulse,true);
    assert.equal(flight.ring,true);
    assert.equal(flight.groundGlow,true);
    assert.equal(flight.shards,true);
    assert.equal(sample({track:'coast'}).pulse,true);
    assert.equal(sample({endless:true}).pulse,true);
    assert.equal(sample({altitude:0}).pulse,true);
    assert.equal(sample({tier:'cell'}).pulse,true);
    for (const tier of ['tank','cell']) {
      const track='stormline-megacity';
      const storm=sample({track,tier});
      assert.equal(storm.pulse,false,`no floating road contact decal for a Stormline ${tier}`);
      assert.equal(storm.ring,true);
      assert.equal(storm.shards,true);
      assert.equal(sample({track,tier,inShortcut:false}).pulse,true);
      assert.equal(sample({track,tier,altitude:0}).pulse,true);
      assert.equal(sample({track,tier,endless:true}).pulse,true);
    }
    const snow='frostbite-canyon';
    for (const tier of ['cell','tank','overcharge']) {
      const airborne=sample({track:snow,tier});
      assert.equal(airborne.pulse,false,`no floating road mark on a Frostbite ${tier}`);
      assert.equal(airborne.ring,true);
      assert.equal(airborne.shards,true);
      assert.equal(sample({track:snow,tier,altitude:0}).pulse,true);
      assert.equal(sample({track:snow,tier,inShortcut:false}).pulse,true);
      assert.equal(sample({track:snow,tier,endless:true}).pulse,true);
    }
    assert.deepEqual(sample({track:snow,tier:'can'}),sample({track:snow,tier:'can',inShortcut:false}));
    for (const tier of ['cell','tank','overcharge']) {
      const track='volcanic-crown', lava=sample({track,tier});
      assert.equal(lava.pulse,false,`no floating road mark on a Volcanic ${tier}`);
      assert.equal(lava.ring,true);
      assert.equal(lava.shards,true);
      assert.equal(sample({track,tier,altitude:0}).pulse,true);
      assert.equal(sample({track,tier,inShortcut:false}).pulse,true);
      assert.equal(sample({track,tier,endless:true}).pulse,true);
    }
    assert.equal(sample({track:'stormline-megacity',tier:'overcharge'}).pulse,true);
    for (const tier of ['cell','tank','overcharge']) {
      const track='monsoon-ruins', rain=sample({track,tier});
      assert.equal(rain.pulse,false,`no floating road mark on a Monsoon ${tier}`);
      assert.equal(rain.ring,true);
      assert.equal(rain.shards,true);
      assert.equal(sample({track,tier,altitude:0}).pulse,true);
      assert.equal(sample({track,tier,inShortcut:false}).pulse,true);
      assert.equal(sample({track,tier,endless:true}).pulse,true);
    }
    for(const tier of ['cell','tank','overcharge']){
      const track='cosmic', orbital=sample({track,tier});
      assert.equal(orbital.pulse,false,`no floating road mark on a Cosmic ${tier}`);
      assert.equal(orbital.ring,true);
      assert.equal(orbital.shards,true);
      assert.equal(sample({track,tier,altitude:0}).pulse,true);
      assert.equal(sample({track,tier,inShortcut:false}).pulse,true);
      assert.equal(sample({track,tier,endless:true}).pulse,true);
    }
    assert.equal(sample({track:'skyfall-archipelago'}).pulse,true);
  }finally{delete globalThis.devicePixelRatio;}
});

test('Aurora finishing tanks keep gold hoops, ground flash and particles without overpainting the chase car',()=>{
  globalThis.devicePixelRatio=1;
  const sample=({track='aurora',distance=9695,endless=false,altitude=0,reduced=false,tier='tank',markerDistance=distance,markerAltitude=altitude}={})=>{
    const scene=new THREE.Scene(),pose=new THREE.Object3D(),race=createRace(track),effects=createEffects(scene,()=>0);
    scene.add(pose);race.phase='racing';race.endless=endless;race.rings=[];
    Object.assign(race.player,{distance:distance+3,x:0,altitude,inShortcut:altitude>0});
    const marker={distance:markerDistance,x:0,altitude:markerAltitude,tier};race.pickups=[marker];
    const render=dt=>effects.update(race,dt,0,false,reduced,[pose],{quality:'medium'});
    render(.016);Object.assign(marker,{taken:true,downUntil:99});render(.18);
    const active=scene.getObjectByName('Pickup collect VFX').children.find(n=>n.visible&&n.userData.tier===tier);
    assert.ok(active);
    const r=active.getObjectByName('energy shockwave 0');
    const glow=active.getObjectByName('Pickup tank ground glow');
    const flash=active.getObjectByName('energy flash');
    const shards=active.getObjectByName('energy shards');
    const v={ring:r.visible,power:r.material.uniforms?.power?.value??r.material.opacity,groundGlow:glow?.material.opacity,
      flash:flash.material.opacity,shards:shards.count};
    effects.dispose();return v;
  };
  try{
    const ground=sample({distance:9250}),fade=sample();
    assert.ok(fade.ring&&fade.power>0&&fade.power<=ground.power*.20,'use a restrained gold ring on the last Aurora straight');
    assert.equal(fade.groundGlow,ground.groundGlow);
    assert.equal(fade.flash,ground.flash);
    assert.equal(fade.shards,ground.shards);
    assert.equal(sample({track:'canyon'}).power,ground.power);
    assert.equal(sample({distance:9466}).power,ground.power);
    assert.equal(sample({distance:9469}).power,fade.power);
    assert.equal(sample({distance:9951}).power,ground.power);
    assert.equal(sample({endless:true}).power,ground.power);
    assert.equal(sample({altitude:6}).power,ground.power);
    assert.equal(sample({markerDistance:9450,markerAltitude:6}).power,fade.power,
      'the followed tank hoop uses the current grounded race camera, not where the player took it');
    assert.equal(sample({altitude:6,markerAltitude:0}).power,ground.power);

    assert.deepEqual(sample({reduced:true}),sample({distance:9250,reduced:true}));
    assert.deepEqual(sample({tier:'cell'}),sample({distance:9250,tier:'cell'}));
  }finally{delete globalThis.devicePixelRatio;}
});

test('Coast keeps the 3.350 km ground can before collection and cedes its spent model to the existing take effect',()=>{
  globalThis.devicePixelRatio=1;
  function capture({quality='high',track='coast',site=3350,alt=0,flight=false,endless=false,travel=3.165,carLane=0}={}){
    const scene=new THREE.Scene(), pose=new THREE.Object3D(), race=createRace(track);
    const effects=createEffects(scene,()=>0);
    scene.add(pose);race.phase='racing';race.endless=endless;race.rings=[];
    Object.assign(race.player,{distance:site-2,x:0,altitude:alt,inShortcut:flight});
    const item={tier:'can',distance:site,x:0,altitude:alt};
    race.pickups=[item];
    const step=dt=>effects.update(race,dt,0,false,false,[pose],{quality});
    const count=()=>drawnMarkers(scene.getObjectByName('Nitro pickups')).length;
    try {
      step(.016); const approach=count();
      race.player.distance=site+travel; race.player.x=carLane;
      Object.assign(item,{taken:true,downUntil:99});
      step(5/60);
      const collected=count();
      const effectsRemain=scene.getObjectByName('energy shards')?.visible;
      return {approach,collected,effectsRemain};
    } finally {effects.dispose();}
  }
  try {
    assert.equal(capture().approach,1);
    assert.equal(capture().collected,0);
    assert.equal(capture({quality:'medium'}).collected,0);
    assert.equal(capture().effectsRemain,capture({site:3351}).effectsRemain);
    for(const args of [{quality:'low'},{track:'coastal'},{site:3351},{alt:6},{flight:true},{endless:true},{travel:88.16},{carLane:3}]){
      assert.equal(capture(args).approach,1);
      assert.equal(capture(args).collected,1);
    }
  } finally {delete globalThis.devicePixelRatio;}
});
