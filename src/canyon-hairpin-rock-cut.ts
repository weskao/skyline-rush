/** Restage the existing inner sandstone batch at Canyon's broad *actual*
 * right-hand cut, not a cinematic reconstruction of the reference's U-turn. */
export function canyonHairpinInnerWall(metres:number, side:-1|1, enabled:boolean, stock:{metres:number,lane:number,base:number,height:number,width:number,length:number,yaw:number}) {
  if(!enabled||side<0||metres<=5025||metres>=6525)return stock;
  const ease=(v:number)=>{const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x);};
  const blend=ease((metres-5025)/150)*ease((6525-metres)/225);
  const layer=.5+.5*Math.sin(metres*.0197);
  const to=(base:number,value:number)=>base+(value-base)*blend;
  // Keep the atlas station-2 plate at 5.285 km / +29 m in front
  // of the rock. Shift only these neighbouring wall bays, not the sign,
  // track, road furniture or broad continuity treatment on either side.
  const signPocket=14*(1-ease((Math.abs(metres-5285)-42)/46));
  return {...stock,lane:to(stock.lane,26+layer*1.6+signPocket),base:to(stock.base,-10.8),
    width:to(stock.width,17+layer*2.2),height:to(stock.height,28+layer*5),
    length:to(stock.length,105+layer*5),yaw:to(stock.yaw,layer*.07-.035)};
}
