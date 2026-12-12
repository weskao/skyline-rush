import { Color } from 'three';

type Vec = readonly [number, number, number];
type Frame = { readonly point: Vec; readonly right: Vec; readonly up: Vec; readonly forward: Vec };
type Sample = (edge: string, station: number) => Frame;

// The last stake in each group sits before the actual apex, on the outer verge.
const BENDS: Readonly<Record<string, readonly number[]>> = {
  'sandstorm-climb': [235],
  'natural-arch-pass': [485,755],
  'stone-ring-outlet': [79],
};
const SAND = new Color(0xb77b49), DARK = new Color(0x282320);
const POST = new Color(0x554435), AMBER = new Color(0xffbc39);

/** Add the black/amber bend markers to the existing opaque shoulder mesh. */
export function duneBasinMarkers(
  edge: string, from: number, to: number, width: number, sample: Sample, positions: number[], indices: number[],
): number[] | undefined {
  const bends = BENDS[edge];
  if (!bends?.some(end => end >= from && end - 18 < to)) return;
  const base = positions.length / 3;
  const colors: number[] = [];
  for (let v=0;v<base;v++) colors.push(SAND.r,SAND.g,SAND.b);
  for (const end of bends) {
    const before = sample(edge,end-25), after = sample(edge,end+38);
    const direction = Math.sign(before.right.reduce((dot,x,i)=>dot+x*after.forward[i],0));
    if (!direction) continue;
    const offset = -direction * (width/2 + 4.5);
    for (const station of [end-18,end-9,end]) {
      if (station<from || station>=to) continue;
      const f = sample(edge,station);
      const append = (x:number,y:number,z:number,tint:Color) => {
        for(let k=0;k<3;k++) positions.push(f.point[k]+(x+offset)*f.right[k]+y*f.up[k]+z*f.forward[k]);
        colors.push(tint.r,tint.g,tint.b);
      };
      const quad = (corners: readonly Vec[], tint: Color) => {
        const i=positions.length/3;
        for(const [x,y,z] of corners) append(x,y,z,tint);
        indices.push(i,i+1,i+2,i,i+2,i+3);
      };
      const rect = (a:number,b:number,bottom:number,top:number,depth:number,tint:Color) =>
        quad([[a,bottom,depth],[b,bottom,depth],[b,top,depth],[a,top,depth]],tint);
      for(const x of [-.74,.74]) rect(x-.075,x+.075,-1,.67,0,POST);
      rect(-1.12,1.12,.51,1.39,-.065,DARK);
      rect(1.12,-1.12,.51,1.39,.065,DARK);
      quad([[-1.12,1.39,-.065],[1.12,1.39,-.065],[1.12,1.39,.065],[-1.12,1.39,.065]],POST);
      const arrow = (points: readonly (readonly [number,number])[]) =>
        quad(points.map(([x,y])=>[x*direction,y,-.085] as const),AMBER);
      arrow([[-.57,.62],[-.14,.62],[.59,.95],[.16,.95]]);
      arrow([[.16,.95],[.59,.95],[-.14,1.28],[-.57,1.28]]);
    }
  }
  return colors.length>base*3 ? colors : undefined;
}
