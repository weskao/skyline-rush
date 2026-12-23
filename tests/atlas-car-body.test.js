import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, Scene, Vector3 } from 'three';
import { carBodyBox } from '../scripts/atlas-car-body.mjs';
import { createAeroVFX } from '../src/aero-vfx.js';
import { installHeadlights } from '../src/car-running-lights.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { createGhostPhase } from '../src/grace-fade.ts';

const size = car => { car.updateMatrixWorld(true); return carBodyBox(car, new Box3(), new Box3()).getSize(new Vector3()).toArray(); };

test('the drive probes measure the raced car body, not its effects', () => {
  // Assembled like world.js. createGhostPhase turns `transparent` on for the whole car before the first frame.
  const scene = new Scene(), car = makeCar(CAR_STYLES.roadster), bare = size(car);
  scene.add(car); installHeadlights(car); createGhostPhase(car); createAeroVFX(scene, car);
  const raced = size(car);
  raced.forEach((v, i) => assert.ok(Math.abs(v - bare[i]) < .05, `raced car ${raced} differs from the bare body ${bare}`));
  assert.throws(() => carBodyBox(new Group(), new Box3(), new Box3()), /no measurable body/);
});
