import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { createCarBounds } from '../src/car-bounds.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { chooseShowcaseFraming } from '../src/showcase-framing.ts';
import { createSkyScene } from '../src/sky-scene.js';
import { trackFrame } from '../src/track-paths.ts';
import { HERO_PREVIEWS, SHOWCASE_BACKS, showcaseCameraPose } from '../src/track-preview.ts';
import { orientCarOnRoad } from '../src/vehicle-pose.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';

test('the home camera fits the Roadster and rebuilt landmarks on a portrait phone', () => {
  const scene = new Scene(), sky = createSkyScene(scene), tour = createWorldTourScene(scene);
  const player = makeCar(CAR_STYLES.roadster);
  const camera = new PerspectiveCamera(50, 390 / 844, .1, 3000), probe = camera.clone();
  const { projectedCarBounds, carCorner } = createCarBounds(probe, camera, player, () => null);
  scene.add(player);
  try {
    for (const id of ['spiral', 'taipei', 'tokyo', 'alpine', 'coastal', 'cosmic']) {
      const { distance, landmark: kind } = HERO_PREVIEWS[id];
      if (id === 'spiral') sky.update(distance, 'low');
      else tour.update(id, distance, 'low', RACE_TRACKS[id].sections);
      const heroes = id === 'spiral' ? sky.landmarks() : tour.landmarks();
      const landmark = heroes.find(hero => hero.userData.landmarkKind === kind);
      assert.ok(landmark?.visible, id);
      const frame = trackFrame(id, distance);
      const right = new Vector3(...frame.right), axis = new Vector3(...frame.forward).negate();
      const pose = showcaseCameraPose(id, 'drive', 0, true);
      orientCarOnRoad(player, frame);
      for (const altitude of [0, 1.6]) {
        player.position.fromArray(frame.up).multiplyScalar(altitude);
        const eye = player.position.clone().addScaledVector(right, pose.cameraSide).addScaledVector(axis, pose.cameraBack);
        const look = player.position.clone().addScaledVector(right, pose.lookSide).addScaledVector(axis, -pose.lookAhead);
        eye.y += pose.cameraHeight;
        look.y += pose.lookHeight - 1.6;
        projectedCarBounds(eye, look);
        const fit = chooseShowcaseFraming({
          eye, look, axis, right, landmark, probe, corner: carCorner, carBounds: projectedCarBounds,
          spin: value => value, turns: [0], backs: SHOWCASE_BACKS,
        });
        eye.addScaledVector(axis, fit.back);
        look.addScaledVector(right, fit.side).y -= fit.down;
        const car = projectedCarBounds(eye, look, false);
        assert.ok(Object.values(car).every(edge => Math.abs(edge) < .98), `${id} Roadster at ${altitude} m`);
        landmark.traverseVisible(object => {
          if (!object.isMesh) return;
          const position = object.geometry.attributes.position;
          for (let i = 0; i < position.count; i++) {
            carCorner.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld).project(probe);
            assert.ok([carCorner.x, carCorner.y].every(edge => Math.abs(edge) < .98),
              `${id} landmark clips at ${altitude} m: ${carCorner.x.toFixed(2)} / ${carCorner.y.toFixed(2)}`);
          }
        });
      }
    }
  } finally {
    sky.dispose();
    tour.dispose();
  }
});

test('showroom clearance keeps a clear view, prefers the first best move and skips sidesteps while orbiting', async () => {
  const { chooseShowroomClearance } = await import('../src/showcase-framing.ts');
  const { readFileSync } = await import('node:fs');
  assert.deepEqual(chooseShowroomClearance(() => 1, .8, false), [0, 0, 0], 'a clear enough view is kept');
  const scores = new Map([['0,0,3', .5], ['0,0,5', .7], ['-4,0,3', .9], ['4,0,3', .9]]);
  const shareAt = plan => scores.get(plan.join()) ?? .1;
  assert.deepEqual(chooseShowroomClearance(shareAt, .2, false), [-4, 0, 3], 'ties keep the earlier move');
  assert.deepEqual(chooseShowroomClearance(shareAt, .2, true), [0, 0, 5], 'orbit never sidesteps');
  const tried = [];
  chooseShowroomClearance(plan => (tried.push(plan.join()), plan[2] === 5 ? 1 : 0), 0, false);
  assert.deepEqual(tried, ['0,0,3', '0,0,5'], 'a fully clear view stops the search');
  assert.doesNotMatch(readFileSync(new URL('../src/world.js', import.meta.url), 'utf8'), /\[0,0,3\],\[0,0,5\]/, 'world.js no longer owns the plan table');
});
