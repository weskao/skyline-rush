import type { Group, Mesh } from 'three';

type Add = (group: Group, geometry: string, colour: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh;
type Sphere = (group: Group, colour: string, x: number, y: number, z: number, radius: number, geometry?: string) => unknown;
type Box = (group: Group, colour: string, x: number, y: number, z: number, w: number, h: number, d: number) => unknown;

/** Alpine rock cuts: plain orbs, or seeded granite facets for the authored hillside. */
export function buildAlpineRockCut(add: Add, sphere: Sphere, box: Box) {
  return (group: Group, facets = false, size = 1) => {
    for(const [i,[x,r,h]] of ([[-6,8,18],[0,10,24],[6,7,14]] as const).entries()){
      if(!facets) sphere(group,'#6d7168',x,h*.5,0,r,'alpineOrb');
      else {
        const cut=add(group,'alpineRock','#6d7168',x,h*.5,0,r*.95,r*.99,r*.91);
        cut.name='Alpine granite facet';
        cut.rotation.set(.18+i*.26,(size*.618+i*.193)*Math.PI*2,(i-1)*.22);
      }
    }
    box(group,'#51574e',0,1,4,23,2,4);
  };
}
