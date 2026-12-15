import { Color } from 'three';

const SNOW = new Color('#d0dbe7'), MID = new Color('#777e8d');
const ROCK = new Color('#354152'), FOOT = new Color('#132034');

/** Continue the outer roof's existing snow seat into an off-road, opaque rock shoulder. */
export function appendAuroraGalleryRidge(from: number, to: number,
  point: (s: number, lateral: number, height: number, color: Color) => number,
  roofColor: (s: number, lateral: number, height: number) => Color, index: number[]): void {
  const paint = new Color();
  const row = (s: number) => {
    // Slightly overlap the packed roof outside 51m instead of leaving a crack between samplings.
    const root = point(s, 51.7, 24.225, roofColor(s, 51.7, 24.225));
    if (s === from || s === to) return [root, root, root, root, root];
    const w = .82 * Math.sin(Math.PI * (s - from) / (to - from)) ** .59;
    const rock = .56 + .22 * Math.sin(s * .101) + .14 * Math.sin(s * .247) + .08 * Math.cos(s * .019);
    return [root,
      point(s,51.7+w*(12+2*Math.sin(s*.052)),24.225+w*(13+11*rock),MID),
      point(s,51.7+w*(30+6*Math.sin(s*.039)),24.225+w*(27+25*rock),paint.copy(MID).lerp(ROCK,rock*.84)),
      point(s,51.7+w*(58+7*Math.sin(s*.059)),24.225+w*(42+29*rock),paint.copy(SNOW).lerp(ROCK,rock*.7)),
      point(s,51.7+w*88,24.225-w*39,FOOT)];
  };
  let near=row(from);
  for(let s=from;s<to;){
    const next=Math.min(to,s+12), far=row(next);
    for(let i=0;i<near.length-1;i++){
      const a=near[i]!,b=far[i]!,c=far[i+1]!,d=near[i+1]!;
      if(s===from)index.push(a,b,c);        // One fan at each tapered endpoint.
      else if(next===to)index.push(a,b,d);
      else index.push(a,b,c,a,c,d);
    }
    near=far;s=next;
  }
}
