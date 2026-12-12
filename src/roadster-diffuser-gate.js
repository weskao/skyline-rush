import * as THREE from 'three';
import profile from '../assets-src/cars/roadster2/lower-outlet-photo-profile.json' with { type: 'json' };
import { createRoadsterLowerJetVfx } from './roadster-lower-jet-vfx.ts';

import { equippedCarModel, garagePreviewModel } from './car-catalog.ts';

// A fixed frame with one window per lower mouth, and a left and a right pair of shutter leaves.
// Opening: both pairs drop behind the frame, then slide apart sideways into it (roadster_parts.py builds the same).
const FRAME = 'diffuser_gate', LEAVES = [['diffuser_gate_l', -1], ['diffuser_gate_r', 1]];
const { gap, outline, procedural, recess, thickness } = profile.gate;
const UNLATCH = .3; // share of the travel spent dropping behind the frame before the slide
const [halfW, halfH] = procedural.window;
const rect = (x, y, w, h) => new THREE.Path().setFromPoints(
  [[-w, -h], [-w, h], [w, h], [w, -h]].map(([dx, dy]) => new THREE.Vector2(x + dx, y + dy)));
const windows = profile.procedural.centers.map(([x, y]) => [x, y - procedural.y]);
const plate = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * procedural.halfWidth, y * procedural.height)));
plate.holes = windows.map(([x, y]) => rect(x, y, halfW, halfH));
const extrude = shapes => new THREE.ExtrudeGeometry(shapes, { depth: thickness, bevelEnabled: false });
const frameGeometry = extrude(plate);
const leafGeometry = LEAVES.map(([, side]) => extrude(windows.filter(([x]) => x * side > 0)
  .map(([x, y]) => new THREE.Shape(rect(x, y, halfW - gap, halfH - gap).getPoints()))));
export const showsRoadsterRear = studio =>
  ((studio ? garagePreviewModel() : undefined) ?? equippedCarModel()) === 'roadster2';

const finish = new THREE.MeshStandardMaterial({ color: '#292e34', roughness: .74, metalness: .12 });

export function addRoadsterDiffuserGate(car) {
  // Like the other moving body parts, each car has its own material for fading and reflections.
  const material = finish.clone();
  [[FRAME], ...LEAVES].forEach(([name], i) => {
    const mesh = new THREE.Mesh(i ? leafGeometry[i - 1] : frameGeometry, material);
    mesh.name = name;
    mesh.position.set(0, procedural.y, procedural.z);
    car.add(mesh);
  });
}

/** Cosmetic rack, driven by presentation time. Speeds are in m/s. */
export function createRoadsterRearEffects(vehicle, local) {
  const jets = createRoadsterLowerJetVfx(local);
  // [leaf, side, rest x, rest z]: the rest pose is read once per fitted model, never per frame.
  const find = (root, fit) => LEAVES.map(([name, side]) => [root.getObjectByName(name), side])
    .filter(([leaf]) => leaf).map(([leaf, side]) => [leaf, side, leaf.position.x, leaf.position.z, fit.slide]);
  const fallback = find(vehicle, procedural);
  let leaves = fallback, travel = 0, fast = false;

  function pose() {
    const back = recess * THREE.MathUtils.smoothstep(travel, 0, UNLATCH);
    const out = THREE.MathUtils.smoothstep(travel, UNLATCH, 1);
    for (const [leaf, side, x, z, slide] of leaves) {
      leaf.position.x = x + side * slide * out;
      leaf.position.z = z - back;
    }
  }
  function reset() {
    travel = 0;
    fast = false;
    pose();
    jets.reset();
  }

  return {
    reset,
    fit(model) {
      reset();
      leaves = model ? find(model, profile.gate.authored) : fallback;
      jets.fit(model);
    },
    update(dt, allowed, active, speed, calm, boost, nitro) {
      if (dt > 0) {
        fast = active && speed >= (fast ? 50 : 200 / 3.6);
        const open = active && (fast || boost || nitro || jets.mesh.visible);
        const next = calm ? Number(open) : THREE.MathUtils.clamp(travel + (open ? dt / .40 : -dt / .50), 0, 1);
        if (next !== travel) { travel = next; pose(); }
      }
      jets.update(dt, allowed && leaves.length === 2 && travel >= .9, boost, nitro, speed);
    },
  };
}
