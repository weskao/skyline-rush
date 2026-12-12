import * as THREE from 'three';

type GateFrame = { right: number[]; up: number[]; forward: number[] };
type GateItem = { distance: number; spin?: number };

/** Each ring gate faces along its own road frame. The quaternion is cached per gate object
 * (a new race brings new gate objects; the WeakMap lets old ones go). */
export function createGateFacing() {
  const frames = new WeakMap<object, THREE.Quaternion>();
  const basis = new THREE.Matrix4(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  return (item: GateItem, worldFrame: (distance: number, item: GateItem) => GateFrame): THREE.Quaternion => {
    let facing = frames.get(item);
    if (!facing || item.spin) { // a spinning hoop re-bases before its swivel
      const frame = worldFrame(item.distance, item);
      if (!facing) frames.set(item, facing = new THREE.Quaternion());
      facing.setFromRotationMatrix(basis.makeBasis(right.fromArray(frame.right), up.fromArray(frame.up), back.fromArray(frame.forward).negate()));
    }
    return facing;
  };
}
