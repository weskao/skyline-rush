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
export function canyonEntryAt(distance:number) {
  if(!Number.isFinite(distance)||distance<0||distance>=3400)return undefined;
  const bay=Math.floor(distance/60), layer=.5+.5*Math.sin(bay*1.61);
  // Join the inland cliff in the two actual rock cuts; the outboard vista
  // and the approach to the flyable gap keep their original open profile.
  const rockCut=(distance>=480&&distance<=1380)||(distance>=1740&&distance<=2700);
  return bay%5!==0
    ? {offset:-35-(bay%3)*4,height:13+layer*19,base:-7-layer*.9,width:16+layer*10,depth:rockCut?67+layer*10:24+layer*14}
    : {offset:58+(bay%3)*8,height:5+layer*8,base:-7-layer*.9,width:15+layer*12,depth:18+layer*11};
}

const INLAND_CUTS = [[480,1380],[1740,2700]] as const;

/** Break the inland slab silhouette, fading into the fixed existing rock layout at each cut's lips. */
export function canyonCutAttitude(distance:number, lane:number) {
  if(lane>=0||!Number.isFinite(distance))return undefined;
  const span=INLAND_CUTS.find(([from,to])=>distance>=from&&distance<=to);
  if(!span)return undefined;
  const progress=Math.min(1,(distance-span[0])/150,(span[1]-distance)/150);
  const weight=progress*progress*(3-2*progress);
  if(weight===0)return undefined;
  const bay=distance/60;
  return { yaw:weight*.13*Math.sin(bay*2.399963), pitch:weight*.105*Math.cos(bay*1.173),
    crown:1+weight*(.13*Math.sin(bay*1.67)-.035), toe:1+weight*.18*Math.cos(bay*2.04) };
}
