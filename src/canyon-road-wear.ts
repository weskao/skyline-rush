/** Value noise for the Canyon's worn surfaces; `period` wraps the rows so a pattern survives a UV rebase. */
export const CANYON_NOISE_GLSL = `
float canyonHash(vec2 q){ vec3 h=fract(vec3(q.xyx)*.1031); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
float canyonNoise(vec2 q, float period){
  vec2 i=floor(q), f=fract(q), n=vec2(mod(i.y,period),mod(i.y+1.,period)); f=f*f*(3.-2.*f);
  return mix(mix(canyonHash(vec2(i.x,n.x)),canyonHash(vec2(i.x+1.,n.x)),f.x),
    mix(canyonHash(vec2(i.x,n.y)),canyonHash(vec2(i.x+1.,n.y)),f.x),f.y);
}
`;

/** Rubber, aggregate, shoulder sand and cracks of the finite Canyon road, inside the shared asphalt pass. */
export const CANYON_ROAD_WEAR_GLSL = `if (atlasRoadTireWear > 0.) {
  // A whole number of phases at the 64-repeat rebase keeps the worn tire paths fixed.
  float atlasWearPhase = vAtlasRoadUV.y * .125;
  float turn = sin(6.283185*atlasWearPhase);
  float lateral = abs(atlasUV.x-.5 + .010*turn);
  float wheelTrack = abs(abs(lateral-.104)-.033);
  float aa = clamp(fwidth(vAtlasRoadUV.x),.003,.042);
  float rubber = (1.-smoothstep(.008,.020+aa,wheelTrack))*(1.-smoothstep(.018,.042,aa));
  float wearDensity = .58 + .19*turn + .13*sin(6.283185*atlasWearPhase*4.+1.7) + .11*atlasCoarse;
  // Canyon's existing wash of rubber sits on weathered charcoal aggregate.
  // The 64-tile period matches the streaming rebase, including at tile seams.
  vec2 canyonAggregateCell = vec2(vAtlasRoadUV.x*204.+6.*sin(6.283185*(vAtlasRoadUV.y*.5+atlasUV.x*3.)),
    vAtlasRoadUV.y*224.+11.*sin(atlasUV.x*29.)+3.*sin(6.283185*vAtlasRoadUV.y*.125));
  vec2 canyonAggregateAA = fwidth(canyonAggregateCell);
  float canyonAggregateFade = 1.-smoothstep(.31,.87,max(canyonAggregateAA.x,canyonAggregateAA.y));
  vec2 canyonAggregateSeed = floor(vec2(canyonAggregateCell.x,mod(canyonAggregateCell.y,14336.)));
  float canyonAggregate = (atlasGrain(vec2(dot(canyonAggregateSeed,vec2(11.13,-3.01)),
    dot(canyonAggregateSeed,vec2(3.69,17.27))))-.5)*canyonAggregateFade;
  float canyonGranular = .53+.25*sin(6.283185*(vAtlasRoadUV.y*.125+atlasUV.x*.83))
    +.18*sin(6.283185*(vAtlasRoadUV.y*.4375-atlasUV.x*1.83));
  float canyonShoulder = smoothstep(.55,.99,abs(2.*atlasUV.x-1.)+.07*canyonGranular);
  diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.78,.83,.89),
    .64-.39*canyonShoulder);
  diffuseColor.rgb *= 1.+.17*canyonAggregate+.085*(canyonGranular-.5);
  diffuseColor.rgb = mix(diffuseColor.rgb,atlasGroundTint,
    canyonShoulder*(.14+.12*canyonGranular));
  diffuseColor.rgb *= 1.-atlasRoadTireWear*rubber*wearDensity;
  // Settled patches of alligator cracking; the cells repeat on the same 64-tile rebase, and thin out before a pixel.
  vec2 canyonCrackCell = vAtlasRoadUV*15.;
  float canyonCrackPixel = max(fwidth(canyonCrackCell.x),fwidth(canyonCrackCell.y));
  float canyonCrackPatch = smoothstep(.5,.68,canyonNoise(canyonCrackCell*.2,192.))*(1.-smoothstep(.03,.13,canyonCrackPixel));
  if (canyonCrackPatch > 0.) {
    float canyonCrackField = canyonNoise(canyonCrackCell,960.)+.42*canyonNoise(canyonCrackCell*3.,2880.)
      +.2*canyonNoise(canyonCrackCell*9.,8640.);
    float canyonCrackLine = min(abs(canyonCrackField-.68),min(abs(canyonCrackField-.93),abs(canyonCrackField-.47)));
    float canyonCrack = 1.-smoothstep(.012,.034+canyonCrackPixel*1.5,canyonCrackLine);
    diffuseColor.rgb *= 1.-.55*canyonCrack*canyonCrackPatch;
  }
}`;
