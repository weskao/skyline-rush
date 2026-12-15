import { MathUtils } from 'three';

/** Tracks whose road pickups clear the chase view as the car reaches them (not in Endless). */
export const CHASE_CLEAR_PICKUPS: ReadonlySet<string> = new Set(['canyon','aurora','alpine','taipei','cosmic','coastal','monsoon-ruins','frostbite-canyon','dune-tempest','skyfall-archipelago','volcanic-crown','stormline-megacity']);

/** Keep approaching markers at full scale until they are right over the chase silhouette. */
export function chasePickupTier(trackId: string, endless: boolean, inShortcut: boolean): 'tank'|'cell'|null {
  if (endless) return null;
  if (trackId==='monsoon-ruins') return 'tank';
  return trackId==='canyon'&&inShortcut ? 'cell' : null;
}

export function closePickupScale(ahead: number, cross: number, vertical: number): number {
  if (ahead<=0||ahead>=5.5) return 1;
  const blend=Math.max(MathUtils.smoothstep(ahead,1,5.5),
    MathUtils.smoothstep(Math.abs(cross),.85,2.8),MathUtils.smoothstep(Math.abs(vertical),.6,2.1));
  return .15+.85*blend;
}


/** Road-surface decals stay grounded. Keep the airborne collection ring,
 * fitted vehicle effect and reward on the validated flight cameras. */
export function pickupHasGroundContact(trackId:string,endless:boolean,inShortcut:boolean,tier:string,altitude:number):boolean {
  if(endless||!inShortcut||!(altitude>.2))return true;
  if(trackId==='coastal')return tier!=='tank';
  if(trackId==='cosmic'||trackId==='frostbite-canyon'||trackId==='volcanic-crown'||trackId==='monsoon-ruins')
    return tier!=='cell'&&tier!=='tank'&&tier!=='overcharge';
  return trackId!=='stormline-megacity'||(tier!=='tank'&&tier!=='cell');
}

/** Keep the gold hoop readable without washing over the tail on Aurora's finishing stretch. */
export function pickupTankHoopStrength(trackId:string,endless:boolean,distance:number,altitude:number):number {
  return trackId==='aurora'&&!endless&&altitude<=.2&&distance>=9470&&distance<=9950?.16:1;
}

/** Low flight camera: only pickups collected airborne on finite Tokyo routes. */
export function useTokyoAirbornePickupCap(trackId:string,endless:boolean,inShortcut:boolean,eventAltitude:number):boolean {
  return trackId==='tokyo'&&!endless&&inShortcut&&eventAltitude>.2;
}

/** Keep only the affected collected models out of the finite chase view. */
export function useTrackPickupAbsorptionCap(trackId:string,endless:boolean,tier:string):boolean {
  return !endless && ((trackId==='spiral'&&(tier==='can'||tier==='cell')) || (trackId==='neon'&&tier==='cell'));
}

/** Shrink the collected model only on finite flight shortcuts; approach markers are unchanged. */
export function useFlightTankPickupCap(trackId:string,endless:boolean,inShortcut:boolean,quality?:string):boolean {
  return !endless&&inShortcut&&(trackId==='coastal'||trackId==='volcanic-crown'||(trackId==='coast'&&quality!=='low'));
}
