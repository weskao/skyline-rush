import { AURORA_CURTAIN_GLSL } from './aurora-sky-curtains.ts';
import { ROAD_UV_METRES } from './geometry.ts';

export const AURORA_ROAD_MIRROR_GLSL = AURORA_CURTAIN_GLSL + 'uniform vec2 atlasAuroraRoadClock;\n';

/** Sample the sky's existing curtains on the black ice and the wet asphalt without
 * an extra render pass. Keep the stretched breakup road-relative and continuous. */
export const AURORA_ROAD_MIRROR_EMISSION = `
  if ((atlasLakeIceGlare > 0.0 || auroraWetSheen > 0.0) && atlasAuroraRoadClock.y > 0.0) {
    vec3 towardEye = normalize(vViewPosition);
    float skim = 1.0 - clamp(dot(towardEye,normal),0.0,1.0);
    vec3 reflected = inverseTransformDirection(reflect(-towardEye,normal),viewMatrix);
    float station = vAtlasRoadUV.y * ${ROAD_UV_METRES.toFixed(1)} + atlasRoadIceOrigin.x;
    float grain = sin(atlasUV.x*62.0 + .47*sin(station*.036));
    reflected.y += .021 + .028*grain;
    reflected.x += .018*sin(atlasUV.x*31.0-station*.018);
    vec3 ribbons = atlasAuroraCurtain(normalize(reflected),atlasAuroraRoadClock.x,atlasAuroraRoadClock.y);
    float streak = .66 + .17*grain + .17*atlasFine;
    float iceMirror = max(atlasBlackIce,.62*auroraWetSheen) * pow(skim,3.0) * streak * (1.0-.68*atlasIceScratch);
    totalEmissiveRadiance += ribbons * iceMirror * .83;
  }
`;
