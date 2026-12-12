import { Color } from 'three';
import { monsoonTerrainHeight, sampleMonsoonRoute } from './monsoon-ruins.ts';

// Authored ground-scene stations below the exterior of the aerial approach.
const SHELVES = [
  [6996,38,9,16,3.3],[7068,49,11,18,2.8],[7154,40,8,15,3.4],
  [7232,54,12,18,2.6],[7270,38,8,12,3.3],
] as const;
const OUTLINE = [[-.53,-.87],[.54,-.77],[.96,-.16],[.53,.85],[-.41,.92],[-.88,.14]] as const;
const BANDS = [[1,-.9,0x50564d],[.96,1.1,0x646a5e],[.72,0,0x788168]] as const;

export function appendMonsoonSkybridgeOutcrops(
  from: number, to: number, side: -1 | 1, xyz: number[], rgb: number[], faces: number[],
) {
  if (side < 0 || to <= SHELVES[0][0] || from > SHELVES[SHELVES.length-1][0]) return;
  const firstIndex=faces.length;
  const stations: [number, number][]=[];
  const color=new Color();
  const n=OUTLINE.length;
  for (const [station,lateral,width,length,top] of SHELVES) {
    if (station<from || station>=to) continue;
    stations.push([station,lateral]);
    const first=xyz.length/3;
    for (const [row,[scale,rise,tone]] of BANDS.entries()) for (const [i,[a,b]] of OUTLINE.entries()) {
      const s=station+b*length*scale;
      const d=lateral+a*width*scale;
      const f=sampleMonsoonRoute('ground',s);
      const ebb=Math.sin(station*.13+i*1.78);
      const ground=monsoonTerrainHeight(s,d);
      const y=row===2 ? Math.min(ground+top+.18*ebb,f.point[1]+4.65) : ground+rise;
      xyz.push(f.point[0]+f.right[0]*d,y,f.point[2]+f.right[2]*d);
      color.setHex(tone).multiplyScalar(.89+.15*(.5+.5*ebb));
      rgb.push(color.r,color.g,color.b);
      if (!row) continue;
      const a0=first+(row-1)*n+i,a1=first+(row-1)*n+(i+1)%n;
      faces.push(a0,a1,a0+n,a1,a1+n,a0+n);
    }
    const cap=first+(BANDS.length-1)*n;
    for (let i=1;i<n-1;i++) faces.push(cap,cap+i+1,cap+i);
  }
  if (stations.length) return {firstIndex,lastIndex:faces.length,stations};
}
