import type { Vector3 } from 'three';
import type { DoorLink } from './door-hardware.ts';
import roadsterFit from '../assets-src/cars/roadster2/door-fit.json' with { type: 'json' };
import gtFit from '../assets-src/cars/crimson-gt/door-fit.json' with { type: 'json' };
import riftfinFit from '../assets-src/cars/riftfin-t2/door-fit.json' with { type: 'json' };
import solarFit from '../assets-src/cars/solar-vortex-gt/door-fit.json' with { type: 'json' };
import cyanFit from '../assets-src/cars/cyan-widebody-gt/door-fit.json' with { type: 'json' };

export {roadsterFit,gtFit,riftfinFit,cyanFit,solarFit};
export type DoorFit=Omit<typeof gtFit,'links'|'hardware'> & { canopyInnerX?: number; seatCenterX?: number;
  /** A front shut line that bends: the lower edge (frontZ, frontSlope) carries the hinges near-vertical up to
   *  frontBreakY, then rakes back to the A-pillar at frontUpperSlope. Absent: one straight front plane. */
  frontBreakY?: number; frontUpperSlope?: number;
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
  const planes: DoorPlane[] = [
    p=>side*p.x-inner, p=>p.y-fit.sillY,
    p=>p.z-fit.frontZ-fit.frontSlope*(p.y-fit.sillY),
    p=>fit.rearZ-p.z-fit.rearSlope*(p.y-fit.sillY),
  ];
  const {frontBreakY:y0,frontUpperSlope:upper}=fit;
  if(y0!==undefined&&upper!==undefined){
    const z0=fit.frontZ+fit.frontSlope*(y0-fit.sillY);
    planes.push(p=>p.z-z0-upper*(p.y-y0));
  }
  return planes;
}

/** The front shut line's z at height y: the furthest-back of the front planes. */
export function doorFrontZ(y:number,fit:DoorFit):number {
  const lower=fit.frontZ+fit.frontSlope*(y-fit.sillY);
  const {frontBreakY:y0,frontUpperSlope:upper}=fit;
  if(y0===undefined||upper===undefined)return lower;
  return Math.max(lower,fit.frontZ+fit.frontSlope*(y0-fit.sillY)+upper*(y-y0));
}
