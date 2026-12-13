/** Vary just the transforms of the existing strata at Canyon's final mesa.
 * Absolute sectors keep the escarpment fixed across graphics and streaming tiers. */
export function canyonMesaAt(distance:number) {
  if(!Number.isFinite(distance)||distance<7550||distance>10160)return undefined;
  const bay=Math.floor(distance/60);
  const left=bay%5!==0;
  const layer=.5+.5*Math.sin(bay*.71)*Math.cos(bay*.43);
  return left
    ? {offset:-57-(bay%3)*5,height:34+layer*21,base:-1,width:39+layer*12,depth:41+layer*11}
    : {offset:61+(bay%4)*7,height:8+layer*5,base:-1,width:29+layer*17,depth:20+layer*12};
}

/** The inside cliff sheds closer, lower strata at the road's entry; the other edge stays open. */
export const CANYON_INLAND_ROCK_CUTS = [[480,1380],[1740,2700]] as const;

export function canyonEntryAt(distance:number) {
  if(!Number.isFinite(distance)||distance<0||distance>=3400)return undefined;
  const bay=Math.floor(distance/60), layer=.5+.5*Math.sin(bay*1.61);
  // Join the inland cliff in the two actual rock cuts; the outboard vista
  // and the approach to the flyable gap keep their original open profile.
  const rockCut=CANYON_INLAND_ROCK_CUTS.some(([from,to])=>distance>=from&&distance<=to);
  return bay%5!==0
    ? {offset:-35-(bay%3)*4,height:13+layer*19,base:-7-layer*.9,width:16+layer*10,depth:rockCut?67+layer*10:24+layer*14}
    : {offset:58+(bay%3)*8,height:5+layer*8,base:-7-layer*.9,width:15+layer*12,depth:18+layer*11};
}

/** Off-road talus shelves after the broken crossing; preserve the gap itself. */
export function canyonLandingApronAt(distance:number) {
  if(!Number.isFinite(distance)||distance<4260||distance>5100)return undefined;
  const bay=Math.floor((distance-4260)/60);
  const band=.5+.5*Math.sin(bay*1.41)*Math.cos(bay*.77);
  return bay%2===0
    ? {offset:68+(bay%5)*4,height:8+band*7,base:-1,width:23+band*8,depth:37+band*12}
    : {offset:-48-(bay%4)*4,height:18+band*16,base:-1,width:24+band*7,depth:29+band*12};
}
