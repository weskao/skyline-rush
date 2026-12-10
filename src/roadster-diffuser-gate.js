import * as THREE from 'three';
import profile from '../assets-src/cars/roadster2/lower-outlet-photo-profile.json' with { type: 'json' };
import { createRoadsterLowerJetVfx } from './roadster-lower-jet-vfx.ts';

import { equippedCarModel, garagePreviewModel } from './car-catalog.ts';

const NAME = 'diffuser_gate';
const { angle, outline, procedural, thickness } = profile.gate;
const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * procedural.halfWidth, y * procedural.height)));
const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
export const showsRoadsterRear = studio =>
  ((studio ? garagePreviewModel() : undefined) ?? equippedCarModel()) === 'roadster2';

const finish = new THREE.MeshStandardMaterial({ color: '#292e34', roughness: .74, metalness: .12 });

export function addRoadsterDiffuserGate(car) {
  const hinge = new THREE.Group();
  hinge.name = NAME;
  hinge.position.set(0, procedural.y, procedural.z);
  // Like the other moving body parts, each car has its own material for fading and reflections.
  hinge.add(new THREE.Mesh(geometry, finish.clone()));
  car.add(hinge);
}

/** Cosmetic rack, driven by presentation time. Speeds are in m/s. */
export function createRoadsterRearEffects(vehicle, local) {
  const jets = createRoadsterLowerJetVfx(local);
  const fallback = vehicle.getObjectByName(NAME);
  let gate = fallback, travel = 0, fast = false;

  function reset() {
    if (gate) gate.rotation.x = 0;
    travel = 0;
    fast = false;
    jets.reset();
  }

  return {
    reset,
    fit(model) {
      reset();
      gate = model ? model.getObjectByName(NAME) : fallback;
      jets.fit(model);
    },
    update(dt, allowed, active, speed, calm, boost, nitro) {
      if (dt > 0) {
        fast = active && speed >= (fast ? 50 : 200 / 3.6);
        const open = active && (fast || boost || nitro || jets.mesh.visible);
        travel = calm ? Number(open) : THREE.MathUtils.clamp(travel + (open ? dt / .30 : -dt / .46), 0, 1);
        if (gate) gate.rotation.x = angle * THREE.MathUtils.smoothstep(travel, 0, 1);
      }
      jets.update(dt, allowed && !!gate && travel >= .68, boost, nitro, speed);
    },
  };
}
