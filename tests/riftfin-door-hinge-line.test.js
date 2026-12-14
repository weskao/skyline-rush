// Riftfin T2's conventional front-hinged door (owner refs: door-references/01-03, matte-gray/03-left-profile.png).
// The profile shows the front shut line near-vertical at z ≈ -0.62..-0.67 up to the belt (y ≈ 0.87), then raked along
// the glass to the A-pillar. The hinge axis lies ahead of that line, inside the fender, so the door's front edge swings
// out around it instead of diving under the fender skin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Three from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { doorFrontZ, riftfinFit as fit } from '../src/roadster-door-aperture.ts';
import { partitionDoor } from '../src/roadster-doors.ts';

const hardware = fit.hardware;

test('the front shut line follows the owner profile: vertical to the belt, raked above it', () => {
  assert.ok(Math.abs(fit.frontSlope) <= .09, `lower front line within 5 degrees of vertical: slope ${fit.frontSlope}`);
  assert.ok(fit.frontZ >= -.70 && fit.frontZ <= -.60, `lower front line at z ${fit.frontZ}`);
  assert.ok(fit.frontBreakY >= .80 && fit.frontBreakY <= .92, `bends at the belt: ${fit.frontBreakY}`);
  assert.ok(fit.frontUpperSlope > .5, 'the upper edge rakes back along the glass to the A-pillar');
  assert.deepEqual(fit.release, [0, 0], 'a conventional door turns purely about its pin axis');
});

test('both hinges sit on one vertical axis ahead of the shut line, in the fender cavity', () => {
  assert.ok(hardware, 'door-fit.json carries the shared kit\'s "hardware" block');
  const [lo, hi] = hardware.hingeY;
  assert.ok(lo > fit.sillY + .05 && hi < fit.frontBreakY - .05 && hi - lo > .2, `hinges spread over the door: ${lo}, ${hi}`);
  assert.deepEqual([fit.euler[0], fit.euler[2]], [0, 0], 'one vertical pin axis');
  for (const y of hardware.hingeY) {
    const ahead = doorFrontZ(y, fit) - fit.pivot[2];
    assert.ok(ahead > hardware.knuckleR + .02, `axis ${ahead.toFixed(3)} m ahead of the shut line at y ${y}`);
  }
});

for (const url of [MODEL_MANIFEST['riftfin-t2'].url, MODEL_MANIFEST['riftfin-t2'].lods[0].url]) {
  test(`${url}: every knuckle stays inside the fender skin`, async () => {
    const { scene } = await parseGlb(readFileSync(new URL('../public/' + url, import.meta.url)));
    scene.updateMatrixWorld(true);
    const body = scene.getObjectByName('body');
    const { shell, left, right } = partitionDoor(body.geometry, body.matrixWorld, fit);
    const solid = new Three.Mesh(shell, new Three.MeshBasicMaterial({ side: Three.DoubleSide }));
    solid.matrixAutoUpdate = false; solid.matrix.copy(body.matrixWorld); solid.updateMatrixWorld(true);
    const ray = new Three.Raycaster();
    for (const side of [-1, 1]) for (const y of hardware.hingeY) {
      ray.set(new Three.Vector3(side * 3, y, fit.pivot[2]), new Three.Vector3(-side, 0, 0));
      const hit = ray.intersectObject(solid)[0];
      assert.ok(hit, `fender skin over the hinge at y ${y}`);
      const cover = side * hit.point.x - (fit.pivot[0] + hardware.knuckleR);
      assert.ok(cover > .003, `knuckle ${cover.toFixed(3)} m inside the skin at y ${y} (side ${side})`);
    }
    for (const g of [shell, left, right]) g.dispose();
  });
}
