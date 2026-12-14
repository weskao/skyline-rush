import { Matrix4, Object3D, Vector3 } from 'three';
import { tokyoDriverFrame } from './tokyo-shortcuts.ts';
import { trackFrame } from './track-paths.ts';
import type { TokyoPlacement } from './tokyo-layout.ts';

export function createTokyoPlacer() {
  const frame = new Matrix4(), right = new Vector3(), up = new Vector3(), back = new Vector3();
  return function place(target: Object3D, item: Omit<TokyoPlacement, 'piece'>): void {
    const { point, right: across, up: normal, forward } = tokyoDriverFrame(item.branch, item.at) ?? trackFrame('tokyo', item.at, true);
    right.fromArray(across); up.fromArray(normal); back.fromArray(forward).negate();
    frame.makeBasis(right, up, back);
    target.position.set(point.x, point.y, point.z).addScaledVector(right, item.lateral).addScaledVector(up, item.height ?? 0);
    target.quaternion.setFromRotationMatrix(frame);
    if (item.yaw) target.rotateY(item.yaw);
    target.scale.fromArray(item.scale ?? [1, 1, 1]);
    target.updateMatrix();
  };
}
