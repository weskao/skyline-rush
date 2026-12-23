/** Value noise for the Canyon's worn surfaces; `period` wraps the rows so a pattern survives a UV rebase. */
export const CANYON_NOISE_GLSL = `
float canyonHash(vec2 q){ vec3 h=fract(vec3(q.xyx)*.1031); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
float canyonNoise(vec2 q, float period){
  vec2 i=floor(q), f=fract(q), n=vec2(mod(i.y,period),mod(i.y+1.,period)); f=f*f*(3.-2.*f);
  return mix(mix(canyonHash(vec2(i.x,n.x)),canyonHash(vec2(i.x+1.,n.x)),f.x),
    mix(canyonHash(vec2(i.x,n.y)),canyonHash(vec2(i.x+1.,n.y)),f.x),f.y);
}
`;

/** Distance from `q` to the nearest border between broken asphalt plates, in cells; true distance keeps a crack one width. */
export const CANYON_PLATE_GLSL = `
float canyonPlateBorder(vec2 q, float period){
  vec2 cell=floor(q), near=vec2(9.), next=near; float nearest=99., second=99.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 id=cell+vec2(x,y), row=vec2(id.x,mod(id.y,period));
    vec2 to=id+.1+.8*vec2(canyonHash(row),canyonHash(row+vec2(37.,17.)))-q;
    float d=dot(to,to);
    if(d<nearest){ next=near; second=nearest; near=to; nearest=d; } else if(d<second){ next=to; second=d; }
  }
  return .5*(second-nearest)/max(length(next-near),.001);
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
  // Settled patches of alligator cracking; the plates repeat on the same 64-tile rebase, and thin out before a pixel.
  vec2 canyonCrackCell = vAtlasRoadUV*40.;
  float canyonCrackPixel = max(fwidth(canyonCrackCell.x),fwidth(canyonCrackCell.y));
  float canyonCrackPatch = smoothstep(.5,.68,canyonNoise(canyonCrackCell*.075,192.))*(1.-smoothstep(.08,.33,canyonCrackPixel));
  if (canyonCrackPatch > 0.) {
    const float canyonCrackWidth = .02;
    vec2 canyonCrackWander = vec2(canyonNoise(canyonCrackCell*2.,5120.),canyonNoise(canyonCrackCell*1.5,3840.))-.5;
    float canyonCrackLine = canyonPlateBorder(canyonCrackCell+.3*canyonCrackWander,2560.);
    float canyonCrack = (1.-smoothstep(canyonCrackWidth,canyonCrackWidth+canyonCrackPixel,canyonCrackLine))
      *min(1.,2.*canyonCrackWidth/canyonCrackPixel)*smoothstep(.3,.55,canyonNoise(canyonCrackCell*.5,1280.));
    diffuseColor.rgb *= 1.-.55*canyonCrack*canyonCrackPatch;
  }
}`;
