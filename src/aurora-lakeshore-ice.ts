import { Vector2 } from 'three';
import { classicRoadRoute } from './classic-road-routes.ts';

const LAKE_END = 1990;
const SHORE_ROWS = 9;

export function makeAuroraIce() {
  const route = classicRoadRoute('aurora')!;
  const edge = Array.from({ length: SHORE_ROWS }, (_, i) => {
    // A loose snow apron remains between the asphalt and the frozen water.
    const side = 27 + 4 * Math.sin(i * 1.71) + 2 * Math.sin(i * 2.17);
    return new Vector2(...route.point(i * LAKE_END / (SHORE_ROWS - 1), side));
  });
  return { auroraIceActive: { value: 0 }, auroraIceOrigin: { value: new Vector2() }, auroraIceEdge: { value: edge } };
}

export function updateAuroraIce(uniforms: ReturnType<typeof makeAuroraIce>, track: string,
  origin: { x: number; z: number } | null, distance: number, endless: boolean): void {
  const active = !!origin && track === 'aurora' && !endless && distance < LAKE_END + 420;
  uniforms.auroraIceActive.value = active ? 1 : 0;
  if (active) uniforms.auroraIceOrigin.value.set(origin.x, origin.z);
}

export const AURORA_ICE_UNIFORMS = `
  uniform float auroraIceActive;
  uniform vec2 auroraIceOrigin;
  uniform vec2 auroraIceEdge[${SHORE_ROWS}];
`;

export const AURORA_ICE_COLOR = `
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
    float acrossIce = iceAt.x - iceX;
    float lakeMask = smoothstep(1., 11., acrossIce)
      * (1. - smoothstep(800., 1500., acrossIce))
      * (1. - smoothstep(iceNear, iceNear + 130., iceAt.y))
      * smoothstep(iceFar - 65., iceFar + 55., iceAt.y);
    vec2 iceFootprint = fwidth(iceAt) * vec2(.11,.09);
    if (lakeMask > .001) {
      vec2 frostGrid = iceAt * vec2(.103,.076);
      frostGrid.x += sin(frostGrid.y * .64) * .24;
      frostGrid.y += sin(frostGrid.x * .91 + 1.1) * .26;
      float veinA = abs(fract(frostGrid.x + .31 * frostGrid.y) - .5);
      float veinB = abs(fract(frostGrid.y - .43 * frostGrid.x) - .5);
      float pixel = max(iceFootprint.x, iceFootprint.y);
      float fissure = (1. - smoothstep(.015, .048 + pixel, min(veinA, veinB)))
        * (1. - smoothstep(.12, .52, pixel));
      float breaking = smoothstep(.62, .94, sin(frostGrid.y * .57) * cos(frostGrid.x * .92));
      float reflected = pow(max(0., 1. - abs(normalize(cameraPosition - p).y)), 4.);
      float ribbon = .5 + .5 * sin(iceAt.x * .024 + sin(iceAt.y * .012) * 1.9 - time * .11);
      vec3 ice = mix(vec3(.022,.066,.096), vec3(.095,.21,.26), breaking);
      ice += vec3(.021,.17,.125) * reflected * ribbon * ribbon * .55;
      ice = mix(ice, vec3(.43,.65,.75), fissure * .34);
      col = mix(col, ice, lakeMask);
    }
  }
`;
