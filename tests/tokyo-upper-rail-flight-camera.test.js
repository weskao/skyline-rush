import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Scene, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { createRace } from '../src/game.js';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { TOKYO_ROADSIDE_MODEL } from '../src/tokyo-roadside-manifest.ts';
import { orientTokyoRailChase, raceCameraView, rigBack, rigFov, rigHeight } from '../src/race-camera.ts';
import { tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { trackFrame } from '../src/track-paths.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';

const { sections } = createRace('tokyo', { mode: 'classic' });
const high = tokyoRailBridges().find(row => row.solid && row.across && row.under >= 7.2 && row.under < 9.3 && row.at > 2450 && row.at < 2950);
const desktop = 16 / 9, wide = 844 / 390, portrait = 390 / 844;
function chase(distance, x, altitude, aspect, normalMotion, speed, { fly = true, corridor = false } = {}) {
  const frame = trackFrame('tokyo', distance);
  const forward = new Vector3(...frame.forward), right = new Vector3(...frame.right), up = new Vector3(...frame.up);
  const car = right.clone().multiplyScalar(x).addScaledVector(up, altitude);
  const rig = raceCameraView(0, aspect < .8), fov = normalMotion ? rigFov(rig, speed) : 64;
  const nominal = car.clone().addScaledVector(forward, -rigBack(rig, fov));
  nominal.y += rigHeight(rig, altitude);
  const eye = nominal.clone(), look = car.clone().addScaledVector(forward, rig.ahead);
  const weight = orientTokyoRailChase(eye, look, car, frame.right, sections, distance, altitude, aspect, frame.forward, corridor, fly, x, normalMotion);
  return { eye, nominal, weight, car, right, forward, up, look };
}
function blockedSamples(meshes, { eye, car, right, forward, up }) {
  const ray = new Raycaster();
  let blocked = 0;
  for (const side of [-.65, 0, .65]) for (const height of [.35, .7, 1.1]) {
    const target = car.clone().addScaledVector(right, side).addScaledVector(up, height).addScaledVector(forward, -1.3);
    const sightline = target.sub(eye);
    ray.far = sightline.length() - .15;
    ray.set(eye, sightline.normalize());
    if (ray.intersectObjects(meshes, false).length) blocked++;
  }
  return blocked;
}

test('ordinary chase can see reachable outside-corridor flights under the higher Tokyo girder', async t => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  t.after(() => tour.dispose());
  for (const model of [TOKYO_MODEL, TOKYO_ROADSIDE_MODEL]) {
    const source = await parseGlb(readFileSync(new URL(`../public/${model.url}`, import.meta.url)));
    tour.detailedLook.attachKit(source.scene);
  }
  tour.detailedLook.show(true, true);

  // 2533 m pinned and three positions recorded during the real early FLY drive.
  for (const [distance, x, altitude, speed] of [[2533, 0, 7, 32], [2534.88, .32, 7.05, 88], [2539.28, .32, 7.4, 88], [2543.68, .32, 7.75, 88], [2546, .32, 7.94, 88], [2547, .32, 8.02, 88]]) {
    // The first streamed update adopts the loaded kit; the second has the visible railway batches.
    for (let frame = 0; frame < 2; frame++) tour.update('tokyo', distance, 'high', sections, 30, false, false, 1, true);
    scene.updateMatrixWorld(true);
    const meshes = [];
    scene.traverseVisible(o => { if (o.isMesh && o.material && !o.material.transparent && o.material.depthWrite !== false) meshes.push(o); });
    for (const aspect of [desktop, wide, portrait]) for (const normal of [true, false]) {
      const p = chase(distance, x, altitude, aspect, normal, speed);
      assert.equal(blockedSamples(meshes, p), 0, `${distance} m /${altitude} m, ${aspect}, normalMotion ${normal}`);
      assert.deepEqual([p.eye.x,p.eye.z], [p.nominal.x,p.nominal.z], 'only the eye height needs changing');
    }
  }
});

test('the higher outside-corridor guard eases and does not replace the other chase rigs', () => {
  const sample=(d,y=7,options={})=>chase(d,0,y,wide,true,32,options);
  const at=sample(high.at), approach=sample(high.from-10), release=sample(high.to+9);
  assert.ok(approach.weight > 0 && approach.weight < at.weight);
  assert.ok(release.weight > 0 && release.weight < at.weight);
  assert.ok(approach.eye.y > at.eye.y && release.eye.y > at.eye.y);
  for (const p of [sample(high.from-22), sample(2549), sample(4870), sample(high.at, high.height), sample(high.at, high.height+.6), sample(high.at, 7, { fly:false }), sample(high.at, 7,{ corridor:true })]) {
    assert.equal(p.weight, 0);
    assert.deepEqual(p.eye.toArray(),p.nominal.toArray());
  }
  const tail=chase(high.to+11,.32,7.9,portrait,true,32);
  assert.ok(tail.weight > release.weight, 'long portrait rig stays down until its trailing eye clears the girder');
  const narrow=chase(high.at,13,6.25,portrait,true,32,{corridor:true});
  assert.equal(narrow.weight,1);
  assert.ok(narrow.eye.clone().sub(narrow.car).dot(narrow.right) < -2.99, 'existing portrait corridor follows its unchanged inland rig');
});
