import type { Group } from 'three';
import { terrainHeight } from './world-tour-terrain-profile.js';

// These meshes are the existing bases; no separate foundation draw or collider.
const SUPPORTS: Readonly<Record<string,number>> = { 'beach-hut':1, 'sea-wall':1, pier:6 };

export function fitCoastalFoundations(group:Group,station:number,lateral:number,rise:number): void {
  const count=SUPPORTS[group.name];
  const scale=group.scale.x;
  if(!count || !(scale>0) || !lateral)return;
  const side=Math.sign(lateral);
  for(let i=0;i<count;i++){
    const footing=group.children[i];
    if(!footing)continue;
    const {position:p,scale:s}=footing;
    const top=p.y+s.y*.5;
    let floor=p.y-s.y*.5;
    for(const x of [-.5,.5])for(const z of [-.5,0,.5]){
      const cross=Math.abs(lateral+(p.x+x*s.x)*scale);
      const along=station-(p.z+z*s.z)*scale;
      const ground=terrainHeight('coastal',along,side,cross) ?? rise;
      // Lower only the foot to meet both the exact placement and the coarse terrain mesh.
      floor=Math.min(floor,(ground-rise-.9)/scale);
    }
    p.y=(floor+top)*.5;
    s.y=top-floor;
  }
}
