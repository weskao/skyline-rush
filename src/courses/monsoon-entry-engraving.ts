type Point = [number, number, number];
type Quad = [Point, Point, Point, Point];
type Surface = { points: Quad; cut: 'stone' | 'bevel' | 'inset' };

/** Three recessed slots on the road-facing side of a weathered capstone.
 * All added positions stay on the old face or inside the existing block. */
export function carveMonsoonLintel(face: readonly Point[]): Surface[] {
  const [a,b,c,d] = face as Quad;
  const at=(u:number,v:number,depth:number):Point=>{
    const along = (i:0|1|2) => (a[i]+(b[i]-a[i])*u)*(1-v)+(d[i]+(c[i]-d[i])*u)*v;
    return [along(0)+depth,along(1),along(2)];
  };
  const rect=(l:number,r:number,bot:number,top:number,depth=0):Quad=>
    [at(l,bot,depth),at(r,bot,depth),at(r,top,depth),at(l,top,depth)];
  const bot=.23, top=.75;
  const parts: Surface[] = [
    {points:rect(0,1,0,bot),cut:'stone'}, {points:rect(0,1,top,1),cut:'stone'},
  ];
  let last=0;
  for (const [lo,hi] of [[.18,.30],[.42,.56],[.66,.84]] as const) {
    parts.push({points:rect(last,lo,bot,top),cut:'stone'});
    const rim=rect(lo,hi,bot,top), groove=rect(lo+.024,hi-.021,bot+.08,top-.09,.13);
    for (let j=0;j<4;j++) {
      const k=(j+1)%4;
      parts.push({points:[rim[j]!,rim[k]!,groove[k]!,groove[j]!],cut:'bevel'});
    }
    parts.push({points:groove,cut:'inset'});
    last=hi;
  }
  parts.push({points:rect(last,1,bot,top),cut:'stone'});
  return parts;
}
