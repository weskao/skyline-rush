// The rear exhaust ports every rear-port VFX module draws from (aero-vfx.js `Rear ports`). The contract four sit on
// the procedural Roadster's nozzles; a GLB that authors another set of `nozzle_rear_NN` pivots gets one port per nozzle.
import type { Object3D } from 'three';

export interface RearPort { readonly auxiliary?: readonly number[]; readonly position: readonly number[]; readonly direction: readonly number[]; readonly size: number }

export const REAR_PORTS: readonly RearPort[] = [-0.62, -0.22, 0.22, 0.62].map(x => ({ position: [x, 0.64, 2.39], direction: [0, 0, 1], size: 0.065 }));
const NOZZLE = /^nozzle_rear_\d\d$/;

/** A node's pivot in its root's frame: the summed positions up the tree (the GLBs export unrotated, unscaled parents). */
export function pivotOf(node: Object3D, root: Object3D): [number, number, number] {
  const pivot: [number, number, number] = [0, 0, 0];
  for (let at: Object3D | null = node; at && at !== root; at = at.parent) { pivot[0] += at.position.x; pivot[1] += at.position.y; pivot[2] += at.position.z; }
  return pivot;
}

/**
 * The ports to draw for a shown model, relative to the `Rear ports` group, which garage-model.ts anchors on
 * `nozzle_rear_01`: REAR_PORTS itself without a model, without `nozzle_rear_01`, or with the contract's four spacing
 * (Roadster, Crimson GT keep exactly today's ports); otherwise one port per nozzle at its pivot × the instance scale.
 */
export function rearPortsOf(model?: Object3D): readonly RearPort[] {
  const nozzles: Object3D[] = [];
  model?.traverse(object => { if (NOZZLE.test(object.name)) nozzles.push(object); });
  nozzles.sort((a, b) => a.name < b.name ? -1 : 1);
  if (!model || nozzles[0]?.name !== 'nozzle_rear_01') return REAR_PORTS;
  const pivots = nozzles.map(node => pivotOf(node, model)), first = pivots[0]!, anchor = REAR_PORTS[0]!.position;
  const contract = pivots.length === REAR_PORTS.length && pivots.every((pivot, i) =>
    pivot.every((value, axis) => Math.abs(value - first[axis]! - (REAR_PORTS[i]!.position[axis]! - anchor[axis]!)) < 1e-6));
  if (contract) return REAR_PORTS;
  const { x, y, z } = model.scale;
  return pivots.map(([px, py, pz], i) => {
    const auxiliary = model.getObjectByName(nozzles[i]!.name.replace('rear', 'aux'));
    const port: RearPort = {
      position: [anchor[0]! + (px - first[0]) * x, anchor[1]! + (py - first[1]) * y, anchor[2]! + (pz - first[2]) * z],
      direction: REAR_PORTS[0]!.direction, size: REAR_PORTS[0]!.size,
    };
    if (!auxiliary) return port;
    const [ax, ay, az] = pivotOf(auxiliary, model);
    return { ...port, auxiliary: [(ax - px) * x, (ay - py) * y, (az - pz) * z] };
  });
}
