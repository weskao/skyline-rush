import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { createWorldCinematicFrames } from '../src/world-cinematic-frames.ts';

// Joins between films owned by different modules, driven through the one world controller
// that plays them, so a change on either side of a join cannot reintroduce a cut.
function stage() {
  const camera = new PerspectiveCamera(57, 16 / 9, .1, 2000), player = new Group();
  camera.position.set(0, 2.5, 7.6);
  camera.lookAt(0, 1.5, -34);
  camera.updateMatrixWorld();
  player.add(new Mesh(new BoxGeometry(1.9, 1.2, 4.4), new MeshBasicMaterial()));
  player.updateMatrixWorld(true);
  return { camera, draw: createWorldCinematicFrames({ canvas: {}, camera, player, allowRaceMotion: () => true }) };
}

test('Results to Home: the menu move starts on the finish camera that was held, then lands on the live rig', t => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  for (const [position, x] of [[1, 4], [1, -4], [2, 4], [8, -4]]) {
    const { camera, draw } = stage(), live = camera.position.clone(), eye = () => camera.position.clone();
    const finished = { phase: 'finished', trackId: 'coast', result: { position, time: 61.2 }, player: { x } };
    draw(finished, () => {}, undefined, 700);
    const held = draw(finished, eye, undefined, 3499), travel = held.distanceTo(live);
    assert.ok(travel > 2, `P${position}: the held finish camera is away from the live rig`);
    assert.ok(camera.position.equals(live), 'the film never leaks into the live camera');
    now += 16;
    const home = { phase: 'ready', trackId: 'coast' };
    const first = draw(home, eye);
    // One 16 ms step into an eased move: a sliver of the travel, never a cut.
    assert.ok(first.distanceTo(held) < .03 * travel, `P${position} side ${x}: first Home frame ${first.toArray()} vs held ${held.toArray()}`);
    now += 700;
    assert.ok(draw(home, eye).distanceTo(live) < 1e-3, `P${position}: the move settles on the live rig`);
  }
});
