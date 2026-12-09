/** Vary just the transforms of the existing strata at Canyon's final mesa.
 * Absolute sectors keep the escarpment fixed across graphics and streaming tiers. */
export function canyonMesaAt(distance:number) {
  if(!Number.isFinite(distance)||distance<7550||distance>10160)return undefined;
  const bay=Math.floor(distance/60);
  const left=bay%5!==0;
  const layer=.5+.5*Math.sin(bay*.71)*Math.cos(bay*.43);
  return left
    ? {offset:-57-(bay%3)*5,height:34+layer*21,width:39+layer*12,depth:41+layer*11}
    : {offset:61+(bay%4)*7,height:8+layer*5,width:29+layer*17,depth:20+layer*12};
}
