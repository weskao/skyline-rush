/** The open-water coastal race borrows the reference's horizon clouds, not its
 * road line. The original Coastal Highway and manual weather stay untouched. */
export function coastalMarineCloudDetail(id:string,preset:string,endless:boolean,quality:string) {
  if (id!=='coastal'||preset!=='track'||endless) return 0;
  return quality==='high'?.86:quality==='medium'?.56:0;
}

export const COASTAL_LOW_CLOUD_GLSL=`
  float coastalLowBand=smoothstep(.014,.086,h)*(1.-smoothstep(.24,.59,h));
  float coastalShelf=smoothstep(.41,.69,cloud+max(0.,.2-h)*.10);
  float coastalFringe=smoothstep(.48,.78,cloud);
  float coastalWarm=pow(max(0.,dot(dir,normalize(vec3(-.46,.087,-.884)))),1.7);
  vec3 coastalShadow=mix(vec3(.23,.30,.38),vec3(.39,.32,.32),coastalWarm*.72+.12);
  vec3 coastalLit=mix(vec3(.65,.70,.73),vec3(.88,.63,.46),coastalWarm*.59+coastalBayLight*.12+.14);
  vec3 coastalLowCloud=mix(coastalShadow,coastalLit,coastalFringe);
  col=mix(col,coastalLowCloud,coastalShelf*coastalLowBand*coastalMarineCloud);
`;
