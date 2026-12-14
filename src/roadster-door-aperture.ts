import type { Vector3 } from 'three';
import type { DoorLink } from './door-hardware.ts';
import roadsterFit from '../assets-src/cars/roadster2/door-fit.json' with { type: 'json' };
import gtFit from '../assets-src/cars/crimson-gt/door-fit.json' with { type: 'json' };
import riftfinFit from '../assets-src/cars/riftfin-t2/door-fit.json' with { type: 'json' };
import cyanFit from '../assets-src/cars/cyan-widebody-gt/door-fit.json' with { type: 'json' };

export {roadsterFit,gtFit,riftfinFit,cyanFit};
export type DoorFit=Omit<typeof gtFit,'links'|'hardware'> & { canopyInnerX?: number; seatCenterX?: number;
  /** Turn about one fixed hinge axis through `pivot` (doorPose), so physical pins can carry the door. */
  fixedAxis?: boolean;
  /** Body-to-door links aimed by the shared rig (src/door-hardware.ts); `hardware` is read by the Blender kit only. */
  links?: DoorLink[]; hardware?: Record<string, unknown>;
  /** Interior backdrop for a door longer than the Roadster's: sill [length, centre z] and the rear bulkhead's z. */
  cabin?: { sill: number[]; bulkheadZ: number } };
export type DoorPlane=(p:Vector3)=>number;

// Panels in the T-top use the same front and rear shut planes as the lower door,
// while the inner edge extends farther toward the fixed roof spine.
export function doorAperture(side:number,fit:DoorFit,canopy=false): DoorPlane[] {
  const inner=(canopy ? fit.canopyInnerX : undefined) ?? fit.innerX;
  return [
    p=>side*p.x-inner, p=>p.y-fit.sillY,
    p=>p.z-fit.frontZ-fit.frontSlope*(p.y-fit.sillY),
    p=>fit.rearZ-p.z-fit.rearSlope*(p.y-fit.sillY),
  ];
}
