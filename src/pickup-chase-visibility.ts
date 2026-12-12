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
