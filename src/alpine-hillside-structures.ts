import type { Group } from 'three';
import { terrainHeight } from './world-tour-terrain-profile.js';

// These structural core boxes are authored at ground level. Visual placement
// may deepen their foundations; the measured collision shapes stay unchanged.
const FOUNDATION: Readonly<Record<string, number>> = {
  'stone-wall':0, 'maintenance-hut':0, 'rock-cut':3, pine:0,
};
const slopeHeight = (station: number, side: number, offset: number) =>
  terrainHeight('alpine',station,side,offset) ?? 0;

export function fitAlpineHillside(group: Group, station: number, lateral: number, rise: number) {
  const side = Math.sign(lateral), offset = Math.abs(lateral), scale = group.scale.x;
  if (group.name === 'snowbreak') {
    const reach = 8 * scale;
    const grade = (slopeHeight(station+reach,side,offset)-slopeHeight(station-reach,side,offset))/(2*reach);
    group.rotateX(Math.atan(grade));
    return;
  }
  const index = FOUNDATION[group.name];
  const base = index === undefined ? undefined : group.children[index];
  if (!base || offset<16 || scale<=0) return;
  let ground = rise + .65;
  for (const x of [-.5,.5]) for (const z of [-.5,0,.5]) {
    const cross = Math.abs(lateral+(base.position.x+x*base.scale.x)*scale);
    const along = station-(base.position.z+z*base.scale.z)*scale;
    ground = Math.min(ground,slopeHeight(along,side,cross));
  }
  const floor = Math.min(0,(ground-rise-.65)/scale);
  const top = base.position.y+base.scale.y/2;
  base.position.y = (floor+top)/2;
  base.scale.y = top-floor;
}
