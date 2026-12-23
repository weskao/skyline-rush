import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, MathUtils, Mesh, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createRace } from '../src/game.js';
import { orientTokyoRailChase, RACE_CAMERA, rigBack, rigFov, rigHeight } from '../src/race-camera.ts';
import { tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { trackFrame } from '../src/track-paths.ts';

// c3c95236, Chromium SwiftShader High, 844×390 normal motion, seed 47231.
// Native d=2595.945555555549. Render d is used for the floating render origin.
// Stock/no-car PNGs were byte-identical; every coarse body ray hit batch #6.
const metres = 2595.9422222222156, lateral = 7.5, altitude = 4.999444444444463;
const eye = new Vector3(-6.35174054476616, 6.382976132023542, -10.144915817816212);
const hit = new Vector3(-6.146650833510449, 6.044362146234901, -8.850985465761202);
const instance = [
  -14.890425682067871, 7.770259223179162e-18, -9.964640617370605, 0,
  .05592858046293259, 21.586116790771484, -.08357555419206619, 0,
  12.172992706298828, -.10196799784898758, -18.190425872802734, 0,
  -1365.7156982421875, 10.795485496520996, -1310.5570068359375, 1,
];
const { sections } = createRace('tokyo', { mode: 'classic' });
const row = tokyoRailBridges().find(r => r.kind === 'train' && r.side === 1 && r.offset === 27 && Math.round(r.at) === 2595);
assert.ok(row);
const frame = trackFrame('tokyo', metres), { point } = frame;
const right = new Vector3(...frame.right), forward = new Vector3(...frame.forward);
const car = right.clone().multiplyScalar(lateral).addScaledVector(new Vector3(...frame.up), altitude);

// Undo the known c3 mix at the captured full-follow pose. This calibration is
// independent of the candidate code called by the assertion below.
const headroom = row.under - altitude, t = (headroom - 1.6) / .3;
const oldInward = t * t * (3 - 2 * t);
const sideBasis = car.clone().addScaledVector(right, 9);
const oldInland = car.clone().addScaledVector(right, -3)
  .addScaledVector(forward, -9 / Math.hypot(forward.x, forward.z));
const raw = eye.clone().addScaledVector(sideBasis, -(1 - oldInward)).addScaledVector(oldInland, -oldInward);
const stockInput = new Vector3(car.x + raw.x / (.2 * (1 - oldInward)),
  (eye.y - oldInward * (car.y + 1.7)) / (1 - oldInward) + 2.6, car.z + raw.z / (.2 * (1 - oldInward)));

async function loadRenderedBed(origin = point) {
  const bytes = await readFile(new URL('../public/models/tokyo-afterdark/tokyo-afterdark.glb', import.meta.url));
  const glb = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const solids = [];
  glb.scene.getObjectByName('street_rail_bed').traverse(o => {
    if (o.isMesh && o.material.name === 'Street structure') solids.push(o);
  });
  assert.equal(solids.length, 1);
  const roadbed = new Mesh(solids[0].geometry, solids[0].material);
  roadbed.matrixWorld.fromArray(instance);
  roadbed.matrixWorld.elements[12] -= origin.x;
  roadbed.matrixWorld.elements[13] -= origin.y;
  roadbed.matrixWorld.elements[14] -= origin.z;
  return roadbed;
}

function blocked(roadbed, from, pose = { car, right, forward }, offsets = [-.7, 0, .7], heights = [.15, .42, .68]) {
  let count = 0;
  for (const x of offsets) for (const y of heights) {
    const rear = pose.car.clone().addScaledVector(pose.right, x).addScaledVector(pose.forward, -1.55);
    rear.y += y;
    const direction = rear.sub(from);
    const ray = new Raycaster(from, direction.clone().normalize(), 0, direction.length() - .05);
    if (ray.intersectObject(roadbed, false).length) count++;
  }
  return count;
}

test('the same real lower rail GLB and eye reproduce the captured obstruction; the chase clears it', async () => {
  const roadbed = await loadRenderedBed();
  roadbed.geometry.computeBoundingBox();
  assert.ok(new Box3().copy(roadbed.geometry.boundingBox).applyMatrix4(roadbed.matrixWorld).containsPoint(hit));
  assert.equal(blocked(roadbed, eye), 9, 'positive control: captured stock eye is hidden by the same geometry');
  const corrected = stockInput.clone();
  assert.equal(orientTokyoRailChase(corrected, car.clone(), car, frame.right, sections,
    metres, altitude, 844 / 390, frame.forward, true, true, lateral), 1);
  assert.equal(blocked(roadbed, corrected), 0, 'clear the batched rail bed, not merely the deck envelope');
});

test('wide lower-rail framing stays continuous as the inland eye reaches full weight', () => {
  const relativeEye = free => {
    const alt = row.under - free, body = new Vector3(lateral, alt, 0), desired = new Vector3(lateral, alt + 3.7, 7);
    orientTokyoRailChase(desired, body.clone(), body, [1, 0, 0], sections,
      metres, alt, 844 / 390, [0, 0, -1], true, true, lateral);
    return desired.sub(body);
  };
  for (let i = 0; i < 1000; i++) {
    const a = 1.55 + i * .0004, b = a + .0004;
    const step = relativeEye(a).distanceTo(relativeEye(b));
    assert.ok(step < .03, `headroom ${a.toFixed(4)}→${b.toFixed(4)} moved ${step.toFixed(6)}m`);
  }
  assert.ok(relativeEye(1.8999).distanceTo(relativeEye(1.9001)) < .001);
});

test('the lower-rail release does not swing the eye across the same outboard GLB pillar', async () => {
  // Fixed-alpha stock native frame 166, Chrome 159, identical release assets.
  const at = 2602.612222222215, alt = 5.009444444444464, f = trackFrame('tokyo', at);
  const body = new Vector3(-6.30773281276649, 5.009396530037674, -4.057460635615699);
  const renderedEye = new Vector3(-7.251279907343533, 6.634594168757716, -10.01980239494682);
  const r = new Vector3(...f.right), fw = new Vector3(...f.forward);
  const blend = MathUtils.smoothstep(row.under - alt, 1.6, 1.9);
  const drop = .6 * (1 - MathUtils.smoothstep(at, row.at + 3, row.at + 9));
  const sideEye = body.clone().addScaledVector(r, 9);
  const inlandEye = body.clone().addScaledVector(r, -3).addScaledVector(fw, -9 / Math.hypot(fw.x, fw.z));
  const raw = renderedEye.clone().addScaledVector(sideEye, -(1 - blend)).addScaledVector(inlandEye, -blend);
  const corrected = new Vector3(body.x + raw.x / (.2 * (1 - blend)),
    (renderedEye.y - blend * (body.y + 1.7)) / (1 - blend) + 2 + drop,
    body.z + raw.z / (.2 * (1 - blend)));
  const roadbed = await loadRenderedBed(f.point);
  const rear = { car: body, right: r, forward: fw };
  const hidden = e => blocked(roadbed, e, rear, [-.9, -.65, 0, .65, .9], [.1, .3, .55, .8]);
  assert.equal(hidden(renderedEye), 0, 'stock was already readable at the release frame');
  assert.equal(orientTokyoRailChase(corrected, body.clone(), body, f.right, sections,
    at, alt, 844 / 390, f.forward, true, false, lateral, true), 1);
  assert.equal(hidden(corrected), 0, 'do not sweep through the pillar while restoring the stock eye');
});

// Per-step captures (local-chromium, High, 1280x720): at 5.04 m the eye went through the outboard wall and hid the
// whole car for one frame at 2,596-2,597 m; at 4.5 m with Reduced Motion the wall hid 46% of it.
test('every height that fits under the lower rail keeps the car in view, on every screen shape', async () => {
  const roadbed = await loadRenderedBed(new Vector3());
  const world = roadbed.matrixWorld.clone();
  for (const aspect of [16 / 9, 390 / 844]) for (const alt of [2, 4.5, 5.04, 5.26, 5.5]) for (const x of [4.6, 6, 7.5]) {
    const view = aspect < .8 ? RACE_CAMERA.chasePortrait : RACE_CAMERA.chase, back = rigBack(view, rigFov(view, 100));
    for (let at = row.from - 22; at <= row.to + 34; at += 1) {
      const f = trackFrame('tokyo', at), r = new Vector3(...f.right), fw = new Vector3(...f.forward);
      const body = r.clone().multiplyScalar(x).addScaledVector(new Vector3(...f.up), alt);
      const chaseEye = body.clone().addScaledVector(fw, -back); chaseEye.y += rigHeight(view, alt);
      orientTokyoRailChase(chaseEye, body.clone().addScaledVector(fw, 30), body, f.right, sections, at, alt, aspect, f.forward, true, true, x);
      roadbed.matrixWorld.copy(world);
      for (const [i, axis] of ['x', 'y', 'z'].entries()) roadbed.matrixWorld.elements[12 + i] -= f.point[axis];
      const label = `${at.toFixed(1)} m, ${alt} m high, x ${x}, aspect ${aspect.toFixed(2)}`;
      const hidden = blocked(roadbed, chaseEye, { car: body, right: r, forward: fw }, [-.9, -.45, 0, .45, .9], [.2, .6, 1]);
      assert.equal(hidden, 0, `${hidden} of 15 body rays end on the rail wall at ${label}`);
      const eyeAt = at + chaseEye.clone().sub(body).dot(fw);
      if (eyeAt > row.from && eyeAt < row.to) assert.ok(chaseEye.y < row.under - .2, `eye under the soffit at ${label}`);
    }
  }
});
