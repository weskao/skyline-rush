import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Scene, Vector3 } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { TOKYO_ROAD_SIGNS } from '../src/tokyo-road-sign-plan.ts';
import { trackLocalPosition } from '../src/track-paths.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';

const finish = RACE_TRACKS.tokyo.length;

test('Tokyo repeats the left-kerb parking restriction along the finish boulevard and into the runout', () => {
  const approach = TOKYO_ROAD_SIGNS.filter(sign => sign.at >= 9600 && sign.at < 9680);
  const runout = TOKYO_ROAD_SIGNS.filter(sign => sign.at >= finish + 50 && sign.at < finish + 150);
  for (const [section, signs] of [['9.60 km approach', approach], ['runout', runout]]) {
    assert.equal(signs.length, 1, `${section} has a single roadside reminder`);
    const [sign] = signs;
    assert.equal(sign.face, 'noParking');
    assert.ok(sign.lateral < -16.55 && sign.lateral > -17.35, `${section} sign stands on the left kerb`);
    assert.ok(Math.abs(sign.yaw) < Math.PI / 4, `${section} sign faces approaching traffic`);
  }
});

test('Tokyo keeps both longitudinal edge lines through the timing line and visible runout at Low and Medium', t => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  t.after(() => tour.dispose());
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const quality of ['low', 'medium']) {
    for (const [origin, stations] of [
      [9300, [9270, 9292, 9360, 9600, 9700]],
      [finish, [finish - 6, finish - .5, finish, finish + .5, finish + 6, finish + 90, finish + 450, finish + 1350]],
    ]) {
      tour.update('tokyo', origin, quality, RACE_TRACKS.tokyo.sections);
      scene.updateMatrixWorld(true);
      const paint = scene.getObjectByName('Tokyo lane and edge paint');
      assert.ok(paint.visible);
      for (const at of stations) for (const lateral of [-11.55, 11.55]) {
        ray.ray.origin.fromArray(trackLocalPosition('tokyo', at, lateral, 1, origin, true));
        const hit = ray.intersectObject(paint)[0];
        assert.ok(hit && Math.abs(hit.distance - 1) < .05, `${quality}: flush edge paint at ${at} m, lateral ${lateral}`);
      }
    }
  }
});
