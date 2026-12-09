// The sand wall is strongest before the rock-gate descent at 3.186 km.
// The storm has already cleared before any playable flying branch begins.
const CLEAR_START=2820, CLEAR_END=3480;

export function duneDaylightMix(id:string,preset:string,endless:boolean,quality:string,metres:number) {
  if(id!=='dune-tempest'||preset!=='track'||endless||quality==='low'||!Number.isFinite(metres))return 0;
  const fraction=Math.max(0,Math.min(1,(metres-CLEAR_START)/(CLEAR_END-CLEAR_START)));
  return fraction*fraction*(3-2*fraction);
}
