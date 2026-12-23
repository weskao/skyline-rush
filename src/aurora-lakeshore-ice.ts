import { MathUtils, Vector2 } from 'three';
import { classicRoadRoute } from './classic-road-routes.ts';
import type { VfxQuality } from './vfx-settings.ts';

const LAKE_END = 1990;
const SHORE_ROWS = 9;
const BEND_DETAIL_STATIONS = [1320,1390,1600] as const;
const BEND_ROWS = BEND_DETAIL_STATIONS.length + 3;

/** The frozen lake below the 7.760 km switchback, in route coordinates: centre, long axis and half sizes. */
export const AURORA_TAIL_LAKE = { x: -1032, z: -6579, axisX: .643, axisZ: -.766, along: 600, across: 220 } as const;
const glsl = (n: number) => n.toFixed(3);
const { x: LAKE_X, z: LAKE_Z, axisX: AXIS_X, axisZ: AXIS_Z, along: ALONG, across: ACROSS } = AURORA_TAIL_LAKE;

export function makeAuroraIce() {
  const route = classicRoadRoute('aurora')!;
  function shoreline(s:number,i:number){
    // A loose snow apron remains between the asphalt and the frozen water.
    const side = 27 + 4 * Math.sin(i * 1.71) + 2 * Math.sin(i * 2.17);
    return new Vector2(...route.point(s,side));
  }
  const edge=Array.from({length:SHORE_ROWS},(_,i)=>shoreline(i*LAKE_END/(SHORE_ROWS-1),i));
  const [apronBefore,apronTurn,apronAfter]=BEND_DETAIL_STATIONS.map(s=>shoreline(s,s*(SHORE_ROWS-1)/LAKE_END));
  // Sample the existing offset through the bend: the longer Low chords
  // nearly pinch out the snow between the real guardrail and the lake.
  const bend=[edge[5]!,apronBefore!,apronTurn!,edge[6]!,apronAfter!,edge[7]!];
  return { auroraIceActive: { value: 0 }, auroraIceDetail: { value: 0 }, auroraTailSnow: { value: 0 },
    auroraApronSnow: { value: 0 }, auroraTailLake: { value: 0 },
    auroraIceOrigin: { value: new Vector2() }, auroraIceEdge: { value: edge },
    auroraIceApronBend: { value: bend }, auroraIceApronBendEnabled: { value: 0 } };
}

export function updateAuroraIce(uniforms: ReturnType<typeof makeAuroraIce>, track: string,
  origin: { x: number; z: number } | null, distance: number, endless: boolean, quality: VfxQuality = 'medium'): void {
  const finiteAurora = !!origin && track === 'aurora' && !endless;
  const active = finiteAurora && distance < LAKE_END + 420;
  uniforms.auroraIceActive.value = active ? 1 : 0;
  uniforms.auroraIceDetail.value = active && quality !== 'low' ? 1 : 0;
  uniforms.auroraIceApronBendEnabled.value=uniforms.auroraIceDetail.value;
  uniforms.auroraTailSnow.value = finiteAurora && quality !== 'low' && Number.isFinite(distance)
    ? MathUtils.smoothstep(distance,5900,6300) : 0;
  const apron = finiteAurora && quality !== 'low' && Number.isFinite(distance)
    ? MathUtils.smoothstep(distance, 2220, 2460) * (1 - MathUtils.smoothstep(distance, 3900, 4160))
      + MathUtils.smoothstep(distance, 4460, 4700) : 0;
  uniforms.auroraTailLake.value = finiteAurora && quality !== 'low' && Number.isFinite(distance)
    ? MathUtils.smoothstep(distance, 6700, 7100) * (1 - MathUtils.smoothstep(distance, 9300, 9700)) : 0;
  uniforms.auroraApronSnow.value = apron;
  if (origin && (active || apron > 0)) uniforms.auroraIceOrigin.value.set(origin.x, origin.z);
}

export const AURORA_ICE_UNIFORMS = `
  uniform float auroraIceActive, auroraIceDetail, auroraCurtains, auroraTailSnow, auroraApronSnow, auroraTailLake;
  uniform vec2 auroraIceOrigin;
  uniform vec2 auroraIceEdge[${SHORE_ROWS}];
  uniform vec2 auroraIceApronBend[${BEND_ROWS}];
  uniform float auroraIceApronBendEnabled;
`;

export const AURORA_ICE_COLOR = `
  float snowOutsideLake = 1.;
  if (auroraIceActive > .5) {
    vec2 iceAt = p.xz + auroraIceOrigin;
    float iceNear = auroraIceEdge[0].y;
    float iceFar = auroraIceEdge[${SHORE_ROWS - 1}].y;
    float iceX = auroraIceEdge[0].x;
    for (int i = 0; i < ${SHORE_ROWS - 1}; ++i) {
      vec2 shoreA = auroraIceEdge[i];
      vec2 shoreB = auroraIceEdge[i + 1];
      if (iceAt.y <= shoreA.y)
        iceX = mix(shoreA.x, shoreB.x, clamp((iceAt.y - shoreA.y) / (shoreB.y - shoreA.y), 0., 1.));
    }
    if (auroraIceApronBendEnabled > .5 && iceAt.y < auroraIceApronBend[0].y
      && iceAt.y > auroraIceApronBend[${BEND_ROWS - 1}].y) {
      for (int i = 0; i < ${BEND_ROWS - 1}; ++i) {
        vec2 a = auroraIceApronBend[i], b = auroraIceApronBend[i + 1];
        if (iceAt.y <= a.y)
          iceX = mix(a.x, b.x, clamp((iceAt.y - a.y) / (b.y - a.y), 0., 1.));
      }
    }
    float acrossIce = iceAt.x - iceX;
    // Mirror the editable lake review's endpoints: 65 m at each cap,
    // opening to 1,155 m over 245 m. Low retains the stock offshore fade.
    float iceEnd = clamp(min(iceNear - iceAt.y, iceAt.y - iceFar) / 245., 0., 1.);
    float iceWidth = mix(1., mix(65. / 1155., 1., iceEnd * iceEnd * (3. - 2. * iceEnd)), auroraIceDetail);
    float lakeMask = smoothstep(1., 11., acrossIce)
      * (1. - smoothstep(800. * iceWidth, 1500. * iceWidth, acrossIce))
      * (1. - smoothstep(iceNear, iceNear + 130., iceAt.y))
      * smoothstep(iceFar - 65., iceFar + 55., iceAt.y);
    snowOutsideLake = 1. - lakeMask;
    vec2 iceFootprint = fwidth(iceAt) * vec2(.11,.09);
    if (lakeMask > .001) {
      float frost = smoothstep(.15,.54,sin(iceAt.y*.038 + .8*sin(iceAt.x*.095)));
      float collar = (1. - smoothstep(7.,29.,acrossIce + 5.*sin(iceAt.y*.021))) * (.24 + .45*frost);
      float ripple = .5 + .5 * sin(iceAt.x * .020 + sin(iceAt.y * .010) * 2.4 - time * .10);
      float reflected = pow(max(0., 1. - abs(normalize(cameraPosition - p).y)), 4.);
      vec3 ice = mix(vec3(.025,.065,.097), vec3(.30,.48,.58), collar);
      if (auroraCurtains > 0.) {
        vec3 reflectedSky=reflect(normalize(p - cameraPosition),vec3(0.,1.,0.));
        vec3 frozenRipple=vec3(.018*sin(iceAt.y*.035),.014*(ripple-.5),.013*cos(iceAt.x*.028));
        vec3 reflectedAurora=atlasAuroraCurtain(normalize(reflectedSky+frozenRipple),time,auroraCurtains);
        ice+=reflectedAurora*reflected*(.77-.43*collar)*(.59+.41*ripple);
      } else {
        ice += vec3(.027,.20,.145) * reflected * ripple * ripple * (.52 - .38 * collar);
      }
      if (auroraIceDetail > .5) {
        // The shorter cross-joints stop against longer faults instead of
        // printing a uniform grid. AA fades the plates before pixel shimmer.
        vec2 plate = iceAt * vec2(.066,.048);
        plate.x += sin(plate.y*.69)*.29 + sin(plate.y*1.71)*.11;
        plate.y += sin(plate.x*.83 + 1.7)*.30;
        vec2 stress = fract(vec2(plate.x + .43*plate.y, plate.y - .38*plate.x));
        float along = abs(stress.x-.5);
        float cross = abs(stress.y-.5);
        float pixel = max(iceFootprint.x,iceFootprint.y);
        float seam = 1.-smoothstep(.018,.059 + pixel,along);
        float branch = (1.-smoothstep(.013,.043 + pixel,cross))
          * (1.-smoothstep(.18,.46,stress.x))
          * smoothstep(.40,.61,sin(floor(plate.y)*2.16 + .8*plate.x));
        float fracture = max(seam,branch*.73) * (1.-smoothstep(.11,.42,pixel));
        float powder = smoothstep(.31,.58,sin(plate.x*1.37)*cos(plate.y*1.29)) * (.13 + .17*collar);
        ice = mix(ice,vec3(.31,.48,.58),powder);
        ice = mix(ice,vec3(.47,.67,.76),fracture*(.26 + .2*collar));
      }
      col = mix(col, ice, lakeMask);
    }
  }
  if (auroraTailLake > 0. && auroraCurtains > 0.) {
    vec2 lakeAt = p.xz + auroraIceOrigin - vec2(${glsl(LAKE_X)},${glsl(LAKE_Z)});
    vec2 lakeSpan = vec2(dot(lakeAt,vec2(${glsl(AXIS_X)},${glsl(AXIS_Z)})), dot(lakeAt,vec2(${glsl(-AXIS_Z)},${glsl(AXIS_X)})));
    // Metres inside the shore, broken into small bays.
    float shore = (1. - length(lakeSpan / vec2(${glsl(ALONG)},${glsl(ACROSS)}))) * ${glsl(ACROSS)}
      + 9.*sin(lakeSpan.x*.031) + 5.*sin(lakeSpan.x*.083 + lakeSpan.y*.04);
    float frozen = auroraTailLake * smoothstep(0.,14.,shore);
    if (frozen > .001) {
      snowOutsideLake *= 1. - frozen;
      float rim = 1. - smoothstep(8.,46.,shore + 9.*sin(lakeSpan.x*.057 - lakeSpan.y*.021));
      float sheet = smoothstep(.30,.85,sin(lakeSpan.x*.041 + 1.4*sin(lakeSpan.y*.033))*cos(lakeSpan.y*.052 - .6));
      vec3 lakeIce = mix(vec3(.022,.060,.088), vec3(.27,.43,.53), max(rim*.8,sheet*.34));
      vec3 lakeSky = reflect(normalize(p - cameraPosition),vec3(0.,1.,0.));
      lakeSky += vec3(.018*sin(lakeSpan.y*.035),.012*sin(lakeSpan.x*.020),.013*cos(lakeSpan.x*.028));
      lakeIce += atlasAuroraCurtain(normalize(lakeSky),time,auroraCurtains) * (.74 - .42*rim);
      col = mix(col, lakeIce, frozen);
    }
  }
  if (auroraApronSnow > 0. && auroraCurtains > 0.) {
    // Long wind-packed rolls carry the drifts on past the close powder; each fades before it can shimmer.
    vec2 fieldAt = p.xz + auroraIceOrigin;
    float roll = dot(fieldAt,vec2(.052,.021)) + 1.5*sin(dot(fieldAt,vec2(.011,-.017)));
    float rollAa = 1. - smoothstep(.6,2.2,fwidth(roll));
    float lee = smoothstep(-.1,.85,sin(roll)) * (.55 + .45*sin(dot(fieldAt,vec2(-.013,.019))));
    col *= mix(vec3(1.),vec3(.60,.69,.80),snowOutsideLake*auroraApronSnow*rollAa*lee*.8);
  }
  if (auroraApronSnow > 0. && auroraCurtains > 0. && terrainRange < 350.) {
    // Station-fixed, long powder drifts with uneven broken edges; keep open snow and no extra surface.
    vec2 snowAt = p.xz + auroraIceOrigin;
    float windRows = sin(dot(snowAt, vec2(.17,.059)) + .62*sin(snowAt.y*.077))
      * cos(dot(snowAt, vec2(.021,-.089)) + .39*sin(snowAt.x*.19));
    float drift = smoothstep(.07,.73,windRows);
    float driftDensity = smoothstep(-.27,.72,sin(snowAt.x*.103+snowAt.y*.046));
    float depth = 1. - smoothstep(120.,350.,terrainRange);
    col *= 1. - snowOutsideLake * auroraApronSnow * depth * drift * (.13 + .14*driftDensity);
  }
`;
