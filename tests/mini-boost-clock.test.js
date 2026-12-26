// Simulation clock owns the cue; skipped paints must not lengthen/restart it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMiniBoostStreaks } from '../src/mini-boost-streaks.js';

function fixture() {
  const scene = new THREE.Scene(), pose = new THREE.Object3D(), camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, 9);
  const streaks = createMiniBoostStreaks(scene, []);
  const mesh = scene.getObjectByName('Mini boost streaks');
  const car = { miniBoost: 0, miniBoostEvent: null, braking: false };
  const fire = time => { car.miniBoost = 3.5; car.miniBoostEvent = { time, tier: 0 }; };
  const paint = (raceElapsed, dt = .05, active = true, reducedMotion = false) =>
    streaks.update(car, pose, camera, dt, { active, quality: 'high', reducedMotion, raceElapsed });
  return { car, fire, paint, mesh, streaks };
}

test('a tunnel cue expires at 0.8 race seconds despite capped/skipped render updates', () => {
  const { fire, paint, mesh, streaks } = fixture();
  paint(10);
  fire(10.05);
  paint(10.05);
  assert.equal(mesh.visible, true, 'the actual event paint is visible');
  for (const raceTime of [10.17, 10.29, 10.41, 10.53, 10.65, 10.77]) paint(raceTime);
  assert.equal(mesh.visible, true, 'still visible within the authored 0.8 s window');
  paint(10.85);
  assert.equal(mesh.visible, false, '0.8 race seconds, not the slower render clock');
  streaks.dispose();
});

test('a chained grant during a skipped paint does not replay an expired cue; a later grant does', () => {
  const { fire, paint, mesh, streaks } = fixture();
  paint(5);
  fire(5.05); paint(5.05);
  fire(5.3); paint(5.9);
  assert.equal(mesh.visible, false, 'a refresh during the original cue cannot become a late restart');
  fire(6); paint(6);
  assert.equal(mesh.visible, true, 'a genuinely later grant starts a fresh cue');
  streaks.dispose();
});

test('pause freezes the race-owned cue, reduced motion hides it, and restart clears the play', () => {
  const { car, fire, paint, mesh, streaks } = fixture();
  paint(3);
  fire(3.05); paint(3.05);
  paint(3.25);
  const age = mesh.material.uniforms.age.value;
  paint(3.25, 0, false);
  assert.equal(mesh.material.uniforms.age.value, age, 'paused race clock freezes the cue');
  paint(3.4, .05, true, true);
  assert.equal(mesh.visible, false, 'Reduced Motion still hides the cue');
  paint(3.85);
  assert.equal(mesh.visible, false, 'resuming never lengthens the cue');
  streaks.reset(); car.miniBoost = 0; car.miniBoostEvent = null;
  paint(0); assert.equal(mesh.visible, false, 'new race contains no prior play');
  fire(.05); paint(.05); assert.equal(mesh.visible, true, 'new race can play its own grant');
  streaks.dispose();
});

test('a new grant exactly 48 simulation ticks later can play again despite floating-point time', () => {
  const { fire, paint, mesh, streaks } = fixture();
  paint(10); fire(10.05); paint(10.05);
  fire(10.85); paint(10.85);
  assert.equal(mesh.visible, true, 'the next grant at the 0.8 s boundary starts a new play');
  assert.ok(mesh.material.uniforms.age.value < .05, 'the new grant begins at its own event time, not the old cue');
  streaks.dispose();
});
