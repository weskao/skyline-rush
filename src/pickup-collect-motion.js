import { pickupTankHoopStrength } from './pickup-chase-visibility.ts';
import * as THREE from 'three';
import { animatePrismHoop, animateTankHoop } from './pickup-collect-hoops.js';

const FLAT = -Math.PI / 2, GOLDEN = 2.39996323;
export const scratch = new THREE.Object3D();
const easeOut = t => 1 - (1 - t) * (1 - t);
const bump = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));

export function flash(slot, opacity, scale, x, y, z) {
  slot.flash.material.opacity = Math.max(0, Math.min(.9, opacity)) * slot.visualWeight;
  slot.flash.scale.setScalar(scale * slot.strength);
  slot.flash.position.set(x, y, z);
}
// Writes the pose already set on `scratch` as shard `i`; a zero scale would make a degenerate matrix.
function shard(slot, i, x, y = x, z = x) {
  scratch.scale.set(Math.max(.001, x), Math.max(.001, y), Math.max(.001, z));
  scratch.updateMatrix();
  slot.shards.setMatrixAt(i, scratch.matrix);
}
function beam(slot, age, span, level, rise) {
  slot.beam.visible = age < span;
  if (!slot.beam.visible) return;
  slot.beam.material.opacity = level * Math.sin(Math.PI * age / span) * slot.strength;
  slot.beam.scale.set(.9 * slot.strength, 1 + age * rise, .9 * slot.strength);
}

// Energy can, while the model is absorbed (`f` 0 to 1): embers leave the can and streak into the car. `from` is the can
// relative to the absorption point, in the car's own frame, so the flight never trails behind a fast car.
export function canEmbers(slot, f, from) {
  for (let i = 0; i < slot.particles; i++) {
    const start = (i % 4) * .07, q = Math.min(1, Math.max(0, (f - start) / (.88 - start)));
    const left = 1 - q * q * (3 - 2 * q), a = i * GOLDEN, spread = .18 * Math.sin(Math.PI * q);
    scratch.position.copy(from).multiplyScalar(left);
    scratch.position.x += Math.cos(a) * spread;
    scratch.position.y += Math.sin(a) * spread;
    scratch.lookAt(0, 0, 0); // long axis along the flight
    const size = .5 - .2 * q;
    shard(slot, i, size, size, size * (1 + 2.6 * Math.sin(Math.PI * q)));
  }
}

// Local space follows the car (or sits at the item for a rival): +Y up, +Z behind. Rings beyond the slot's
// quality budget are already hidden; a motion hides more by clearing `visible`.
export const MOTIONS = {
  // Energy cell: a static snap. Two rings contract onto the car while jagged needles discharge into it.
  arcSnap(slot, age, p) {
    const k = slot.visualWeight, pull = easeOut(p);
    slot.rings.forEach((ring, i) => {
      ring.position.set(0, .15 + i * .55, 0);
      ring.rotation.set(FLAT, 0, age * (i ? -9 : 9));
      ring.scale.setScalar((2.7 - 2.1 * pull) * k);
      ring.material.opacity = .85 * Math.sin(Math.PI * p) * k;
    });
    flash(slot, Math.max(1 - age / .12, bump(p, .8, .12)), 1.5, 0, .5, 0);
    for (let i = 0; i < slot.particles; i++) {
      const a = i * GOLDEN, q = Math.min(1, p * 1.25 + (i % 5) * .04), r = 2.6 * (1 - easeOut(q)) + .25;
      const jag = Math.sin(q * 26 + i * 1.7) * .22 * (1 - q);
      scratch.position.set(Math.cos(a) * r - Math.sin(a) * jag, .25 + (i % 4) * .28 + jag, Math.sin(a) * r + Math.cos(a) * jag);
      scratch.rotation.set(0, -a, 0); // long axis along the radius
      shard(slot, i, 2.4 * (1 - q) + .3, .3, .3);
    }
  },
  // Energy can: one contact flash and a small cluster of embers gathering into it.
  canSparks(slot, age, p) {
    const at = slot.shards.position;
    flash(slot, .86 * Math.max(0, 1 - age / .09), .95, at.x, at.y, at.z);
    for (let i = 0; i < slot.particles; i++) {
      const angle = i * GOLDEN, reach = (.24 + (i % 4) * .13) * (1 - easeOut(p));
      scratch.position.set(reach * (.5 + .4 * Math.cos(angle)), reach * (.4 + .6 * Math.sin(angle)), Math.cos(angle) * reach);
      scratch.rotation.set(0, angle, i);
      shard(slot, i, (.7 + (i % 3) * .2) * (1 - p));
    }
  },
  // Gold tubes rise through the fitted car above a soft light at the chassis.
  surge(slot, age, p, frame) {
    const k = slot.visualWeight, strand = Math.max(1, slot.particles >> 1);
    const hoopStrength = pickupTankHoopStrength(frame?.trackId ?? '', !!frame?.endless,
      frame?.car?.distance ?? frame?.distance ?? 0, frame?.car?.altitude ?? 0);
    slot.rings.forEach((ring, i) => animateTankHoop(ring, age, i, k * hoopStrength, true));
    flash(slot, .6 * (1 - age / .3), 2.4, 0, .1, 0);
    const glow = slot.tankGlow;
    glow.visible = age < .49;
    glow.material.opacity = .47 * k * Math.min(1, age / .07) * bump(age, .10, .134);
    glow.position.set(0, .065, .10);
    glow.rotation.x = FLAT;
    glow.scale.set(1.98, 3.53, 1);
    for (let i = 0; i < slot.particles; i++) {
      const n = i >> 1, q = Math.min(1, Math.max(0, p * 1.7 - n / strand * .45));
      const a = (i & 1) * Math.PI + n * .55 + age * 6, r = (1.55 - .5 * q) * k;
      scratch.position.set(Math.cos(a) * r, q * 2.5, Math.sin(a) * r);
      scratch.rotation.set(age * 5, a, 0);
      shard(slot, i, Math.sin(Math.PI * q) * .53);
    }
  },
  // Overcharge core: a prism nova. Three gyro rings on different axes, a 3D starburst and a tall prismatic beam.
  prismNova(slot, age, p) {
    const k = slot.visualWeight;
    slot.rings.forEach((ring, i) => animatePrismHoop(ring, age, i, k, slot.quality === 'high'));
    flash(slot, Math.max(1 - age / .25, .6 * bump(p, .42, .1)), Math.min(4, 1.4 + age * 9), 0, .55, 0);
    beam(slot, age, .45, .3, 6);
    for (let i = 0; i < slot.particles; i++) {
      // Fibonacci directions biased to the upper hemisphere: nothing bursts down through the road.
      const up = 1 - (i + .5) / slot.particles * 1.2, around = Math.sqrt(1 - up * up), a = i * GOLDEN;
      const reach = (4.2 + (i % 5) * .7) * easeOut(p) * k;
      scratch.position.set(Math.cos(a) * around * reach, .55 + up * reach * .8, Math.sin(a) * around * reach);
      scratch.rotation.set(age * 6 + i, a, age * 4);
      shard(slot, i, (1 - p) * (1 + .5 * Math.sin(age * 34 + i * 2.1)) * (i % 6 ? 1.1 : 1.9));
    }
  },
};
