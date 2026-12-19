import * as T from 'three';

/**
 * Shared door-hardware contract for every player car (docs/designs/3d-pipeline/vehicle-door-structure/README.md).
 * GLB nodes per side `<s>` (l|r), children of the model root:
 * - `door_hinge_fixed_<s>`: body-static mounts (fixed knuckles, bracket, jamb returns, seal, striker).
 * - `door_hinge_leaf_<s>`: door-side parts (leaf knuckles, gooseneck, latch, inner skin), carried by the door.
 * - `door_handle_<s>`: exterior handle, carried by the door and always visible.
 * - `door_card_<s>` (optional): interior door card, carried by the door and always visible. A sibling of the
 *   handle, never its child: quantization splits a mesh node that has children, and the handle stops being a Mesh.
 * - each `fit.links[].node + '_<s>'`: a link whose origin is its body anchor, aimed at its door anchor each frame;
 *   its optional `rod` child slides along it (a telescoping strut). Anchors come from door-fit.json, the file the
 *   Blender kit (assets-src/cars/door_kit.py) builds the geometry from.
 * Every `door_<part>_<s>` except the handle and card is hardware: hidden while the doors are shut, so a closed car
 * and every race draw none of it.
 */
export type DoorLink = { node:string; body:number[]; door:number[]; rod?:string };
const SIDES = ['l', 'r'] as const;
const HARDWARE = /^door_(?!handle_|card_)[a-z_]+_[lr]$/;
const MOVING = ['door_handle', 'door_card', 'door_hinge_leaf'];

export const sideTag = (index:number) => SIDES[index]!;
const mirror = (p:number[], sign:number, out:T.Vector3) => out.set(sign * p[0]!, p[1]!, p[2]!);

export const isDoorHardware = (name:string) => HARDWARE.test(name);

/** Show or hide every hardware node in `model`; runs once per mount/detach/dress, never per frame. */
export function setDoorHardwareVisible(model:T.Object3D, visible:boolean):void {
  model.traverse(node => { if (isDoorHardware(node.name)) node.visible = visible; });
}

/** Door-side parts to carry with side `index`'s door group. */
export function movingDoorParts(parent:T.Object3D, index:number):T.Object3D[] {
  const names = MOVING.map(part => `${part}_${sideTag(index)}`);
  return parent.children.filter(child => names.includes(child.name));
}

type Solved = { node:T.Object3D; rod?:T.Object3D; rest:T.Quaternion; rodRest:T.Vector3; anchor:T.Vector3;
  door:T.Vector3; axis:T.Vector3; localAxis:T.Vector3; length:number };

/**
 * Aims each link at its door anchor as the door groups move. `door` is kept in the door group's frame (fixed at
 * bind time), so the link endpoint comes from the same transform that moves the door.
 */
export function createDoorLinkSolver(links:readonly DoorLink[] = []) {
  const solved:Solved[][] = [[], []];
  const at = new T.Vector3(), dir = new T.Vector3(), turn = new T.Quaternion();
  return {
    /** Call with the door groups at their closed pose, before they move. */
    bind(model:T.Object3D, groups:readonly T.Object3D[]) {
      this.release();
      groups.forEach((group, i) => {
        group.updateMatrix();
        const sign = i === 0 ? -1 : 1, toDoor = group.matrix.clone().invert();
        for (const link of links) {
          const node = model.getObjectByName(`${link.node}_${sideTag(i)}`);
          if (!node) continue;
          const anchor = mirror(link.body, sign, new T.Vector3());
          const door = mirror(link.door, sign, new T.Vector3());
          const axis = door.clone().sub(anchor);
          const length = axis.length();
          axis.normalize();
          const rod = link.rod ? node.getObjectByName(`${link.rod}_${sideTag(i)}`) : undefined;
          solved[i]!.push({ node, rod, rest:node.quaternion.clone(), rodRest:rod?.position.clone() ?? new T.Vector3(),
            anchor, door:door.applyMatrix4(toDoor), axis, length,
            localAxis:axis.clone().applyQuaternion(node.quaternion.clone().invert()) });
        }
      });
    },
    /** Re-aim after the door groups' position/quaternion were set for this frame. Allocation-free. */
    update(groups:readonly T.Object3D[]) {
      groups.forEach((group, i) => {
        if (!solved[i]!.length) return;
        group.updateMatrix();
        for (const s of solved[i]!) {
          at.copy(s.door).applyMatrix4(group.matrix);
          dir.subVectors(at, s.anchor);
          const length = dir.length();
          turn.setFromUnitVectors(s.axis, dir.multiplyScalar(1 / length));
          s.node.quaternion.copy(turn).multiply(s.rest);
          s.rod?.position.copy(s.localAxis).multiplyScalar(length - s.length).add(s.rodRest);
        }
      });
    },
    /** Restore every link's authored transform and forget the model. */
    release() {
      for (const side of solved) {
        for (const s of side) { s.node.quaternion.copy(s.rest); s.rod?.position.copy(s.rodRest); }
        side.length = 0;
      }
    },
  };
}
