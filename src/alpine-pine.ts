import type { Group } from 'three';

type Part = (group: Group, colour: string, x: number, y: number, z: number, radius: number, height: number) => void;

/** Alpine conifers share the same meshes; only the authored hillside footing uses the full rim. */
export function buildAlpinePine(rod: Part, cone: Part) {
  return (group:Group, authored=false) => {
    rod(group,'#554b3c',0,5,0,1.4,10);
    if(authored)group.userData.alpinePineRim=true;
    for(const [y,r,h] of [[9,5,11],[14,4,10],[18,3.1,9]] as const)cone(group,'#35574b',0,y,0,r,h);
  };
}
