// The sand wall is strongest before the rock-gate descent at 3.186 km.
// The storm has already cleared before any playable flying branch begins.
const CLEAR_START=2820, CLEAR_END=3480;

const authoredDuneSky=(id:string,preset:string,endless:boolean,quality:string,metres:number)=>
  id==='dune-tempest'&&preset==='track'&&!endless&&quality!=='low'&&Number.isFinite(metres);

export function duneDaylightMix(id:string,preset:string,endless:boolean,quality:string,metres:number) {
  if(!authoredDuneSky(id,preset,endless,quality,metres))return 0;
  const fraction=Math.max(0,Math.min(1,(metres-CLEAR_START)/(CLEAR_END-CLEAR_START)));
  return fraction*fraction*(3-2*fraction);
}

export function duneDustWallMix(id:string,preset:string,endless:boolean,quality:string,metres:number) {
  return authoredDuneSky(id,preset,endless,quality,metres)
    ? 1-duneDaylightMix(id,preset,endless,quality,metres) : 0;
}

// World-space front. At the first reference bend the low shelf occupies
// the right-hand sky; the rock silhouette and road horizon stay clear.
export const DUNE_DUST_WALL_LOBE = { span: [.82,-.57], clearSide: .015, fullSide: .35 } as const;

export const DUNE_DUST_WALL_GLSL = `
vec3 duneDustWall(vec3 dir,vec3 skyColor,float strength,float clock) {
  float side=dot(dir.xz,vec2(${DUNE_DUST_WALL_LOBE.span.join(',')}));
  if (side < ${DUNE_DUST_WALL_LOBE.clearSide} || dir.y <= -.04 || dir.y > .74 || dir.z >= .24) return skyColor;
  vec2 wind=vec2(side*14.0-clock*.053,dir.y*9.5-clock*.014);
  float slope=noise(wind*.53)*.61+noise(wind*1.53)*.28+noise(wind*3.1)*.11;
  float shelf=.29+.29*slope+.04*sin(side*12.0);
  float wall=smoothstep(${DUNE_DUST_WALL_LOBE.clearSide}+.07,${DUNE_DUST_WALL_LOBE.fullSide},
    side + .13*(slope-.45))*(1.0-smoothstep(shelf-.095,shelf+.10,dir.y));
  wall*=smoothstep(-.04,.075,dir.y)*smoothstep(-.24,.34,-dir.z);
  float sunEdge=clamp(smoothstep(.36,.70,slope + .085*side)*.70
    + .28*smoothstep(shelf-.19,shelf+.02,dir.y),0.0,1.0);
  vec3 dust=mix(vec3(.145,.071,.033),vec3(.67,.402,.176),sunEdge);
  return mix(skyColor,dust,wall*strength*.86);
}
`;
