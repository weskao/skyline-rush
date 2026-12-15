import { MathUtils } from 'three';

/** A gradual golden-hour shelf, separate from Coastal Highway and manually picked weather. */
export function coastalShelteredSky(id: string, preset: string, endless: boolean, quality: string, distance: number) {
  return id === 'coastal' && preset === 'track' && !endless && quality !== 'low' && Number.isFinite(distance)
    ? MathUtils.smoothstep(distance,6650,7440) : 0;
}

export function coastalSeawallCrest(id: string, preset: string, endless: boolean, quality: string, distance: number) {
  return id==='coastal'&&preset==='track'&&!endless&&(quality==='high'||quality==='medium')&&distance>5600&&distance<6540
    ? MathUtils.smoothstep(distance,5600,6190)*(1-MathUtils.smoothstep(distance,6338,6540)) : 0;
}
