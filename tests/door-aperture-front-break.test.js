// A front shut line may bend: near-vertical where the hinges carry the door, raked back above the belt to the A-pillar.
// Opt-in per door-fit.json (frontBreakY + frontUpperSlope); a fit without them keeps its one straight front plane.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Three from 'three';
import { doorAperture, doorFrontZ, gtFit, roadsterFit, cyanFit } from '../src/roadster-door-aperture.ts';
import { partitionDoor } from '../src/roadster-doors.ts';

const base = { ...cyanFit, sillY: .36, frontZ: -.67, frontSlope: 0, rearZ: .72, rearSlope: .2, innerX: .5 };
const bent = { ...base, frontBreakY: .85, frontUpperSlope: .93 };

test('the front edge follows the lower line up to the break, then the raked upper line', () => {
  assert.equal(doorFrontZ(.5, bent), -.67);
  assert.equal(doorFrontZ(.85, bent), -.67);
  assert.ok(Math.abs(doorFrontZ(1.05, bent) - (-.67 + .93 * .2)) < 1e-12);
  // Straight fits are unchanged.
  for (const fit of [roadsterFit, gtFit, cyanFit, base]) {
    assert.equal(doorAperture(1, fit).length, 4);
    for (const y of [.4, .8, 1.1]) assert.equal(doorFrontZ(y, fit), fit.frontZ + fit.frontSlope * (y - fit.sillY));
  }
});

test('a point ahead of the raked upper line stays on the body, on both sides', () => {
  for (const side of [-1, 1]) {
    const planes = doorAperture(side, bent);
    const inDoor = (y, z) => planes.every(plane => plane(new Three.Vector3(side, y, z)) > 0);
    assert.ok(inDoor(.6, -.6), 'below the break the door starts at the vertical line');
    assert.ok(!inDoor(1.05, -.6), 'above the break the A-pillar stays fixed');
    assert.ok(inDoor(1.05, doorFrontZ(1.05, bent) + .02));
  }
});

test('partitionDoor cuts a flank along the bent line with no door face ahead of it', () => {
  const flank = new Three.PlaneGeometry(2.2, 1, 44, 20).rotateY(Math.PI / 2).translate(1, .8, 0);
  const { shell, left, right } = partitionDoor(flank, new Three.Matrix4(), bent);
  const p = right.getAttribute('position');
  assert.ok(p.count > 300);
  let above = 0;
  for (let i = 0; i < p.count; i++) {
    assert.ok(p.getZ(i) >= doorFrontZ(p.getY(i), bent) - 1e-6, `door vertex ahead of the front line at y ${p.getY(i)}`);
    if (p.getY(i) > .95) above++;
  }
  assert.ok(above > 0, 'the door reaches above the break');
  assert.equal(left.getAttribute('position').count, 0, 'a right-hand flank has no left door');
  for (const g of [flank, shell, left, right]) g.dispose();
});
