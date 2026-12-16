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

/** A reduced-motion cue for the existing wall-on-horizon weather zone. */
export interface DuneSkyTravel {currentEdgeId: string; localS: number; finished: boolean}
const STONE_RING_DUST_S=[457,539,604,709] as const;
// The authored wall's centre faces this way at local station ~618 m.
const STONE_RING_DUST_AZIMUTH=[-.60,-.80] as const;

export function duneReducedRingDust(id:string,preset:string,endless:boolean,quality:string,travel?:DuneSkyTravel) {
  if (!travel || travel.finished || travel.currentEdgeId!=='stone-ring-corridor' ||
    !authoredDuneSky(id,preset,endless,quality,travel.localS)) return 0;
  const [start,holdFrom,holdTo,end]=STONE_RING_DUST_S;
  const smooth=(from:number,to:number)=>{
    const t=Math.max(0,Math.min(1,(travel.localS-from)/(to-from)));
    return t*t*(3-2*t);
  };
  return smooth(start,holdFrom)*(1-smooth(holdTo,end));
}

export const DUNE_REDUCED_RING_DUST_GLSL = `
vec3 duneReducedRingDustSky(vec3 dir,vec3 col,float amount) {
  // The reduced alternative sits behind all scenery and has no animated input.
  float facing=dot(dir.xz,vec2(${STONE_RING_DUST_AZIMUTH.join(',')}));
  if (facing<.84 || dir.y<-.015 || dir.y>.19) return col;
  float lateral=dot(dir.xz,vec2(.80,-.60));
  float layers=noise(vec2(lateral*9.,dir.y*11.))*.67+noise(vec2(lateral*24.,dir.y*14.))*.33;
  float ceiling=.109+.052*layers;
  float haze=smoothstep(.84,.968,facing)*smoothstep(-.015,.025,dir.y)
    *(1.-smoothstep(ceiling-.045,ceiling+.032,dir.y));
  vec3 sand=mix(vec3(.37,.257,.166),vec3(.64,.473,.301),smoothstep(.22,.81,layers));
  return mix(col,sand,.48*haze*amount);
}
`;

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
