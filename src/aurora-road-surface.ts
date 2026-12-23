import { AURORA_GALLERY_BAYS } from './aurora-gallery.ts';
import { CLASSIC_BEACON_SPACING_M } from './classic-gap-furniture.ts';
import { ROAD_UV_METRES } from './geometry.ts';

/** Aurora's road paint inside the shared atlas asphalt program. The masks are declared for every
 * track because the shared roughness and light chunks read them; only Aurora raises them. */
export const AURORA_ROAD_COLOR = `
float atlasBlackIce = 0.;
float atlasLakeIceGlare = 0.;
float atlasIceScratch = 0.;
float atlasRoadAmber = 0.;
float auroraMelt = 0.;
float auroraWetSheen = 0.;
float auroraBendWet = 0.;
float auroraGallerySpill = 0.;
if (atlasRoadIceOrigin.y > .5) {
  // This branch is uniform across the road; take derivatives before the sector mask.
  float iceScratchCell = atlasUV.x*76.;
  float iceScratchAA = fwidth(iceScratchCell);
  float station = vAtlasRoadUV.y * ${ROAD_UV_METRES.toFixed(1)} + atlasRoadIceOrigin.x;
  vec2 starts = atlasRoadIceRanges.xz;
  vec2 ends = atlasRoadIceRanges.yw;
  // Frost fingers run 4-24 m out of each sector: ragged across the lanes, and complete where the grip changes.
  float glazeRag = 14. + 5.5*sin(atlasUV.x*17.) + 4.5*sin(atlasUV.x*41.+1.7);
  vec2 glazeSpan = smoothstep(starts-glazeRag,starts,vec2(station))
    * (1.-smoothstep(ends,ends+glazeRag,vec2(station)));
  atlasBlackIce = max(glazeSpan.x,glazeSpan.y);
  atlasLakeIceGlare = glazeSpan.x;
  if (atlasBlackIce > 0.) {
    float glazeGrain = sin(station*.043 + atlasUV.x*13.)*.12 + atlasCoarse*.1;
    float frostRim = smoothstep(.74,.99,abs(atlasUV.x*2.-1.)+glazeGrain);
    // Thin, interrupted traces follow the ribbon rather than repeating every UV tile.
    float iceScratchSeed = atlasGrain(vec2(floor(iceScratchCell),3.));
    float iceScratchLength = sin(station*.37+iceScratchSeed*6.283)
      + .47*sin(station*.11+iceScratchSeed*23.);
    float iceScratchDrift = .07*sin(station*.16+iceScratchSeed*8.);
    float iceScratchCross = abs(fract(iceScratchCell)-(.27+.46*iceScratchSeed+iceScratchDrift));
    atlasIceScratch = atlasBlackIce * (1.-frostRim)
      * (1.-smoothstep(.018,.095+iceScratchAA,iceScratchCross))
      * (1.-smoothstep(.15,.55,iceScratchAA))
      * smoothstep(-.15,.87,iceScratchLength) * smoothstep(.13,.78,iceScratchSeed);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.014,.025,.036),atlasBlackIce*(.64+glazeGrain));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.17,.255,.32),atlasIceScratch*.28);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.43,.62,.71),atlasBlackIce*frostRim*.36);
  }
  // A thin meltwater film darkens the ordinary asphalt from the start line to the finish. It drains
  // off the crown and pools in long shapes; loose powder stays in a few broken tyre lines.
  float auroraMeltPool = smoothstep(-.7,1.1,sin(station*.021+atlasUV.x*5.3)+.6*sin(station*.0083-atlasUV.x*9.1));
  auroraMelt = (1.-atlasBlackIce)*(1.-.45*smoothstep(.80,.99,abs(atlasUV.x*2.-1.)))
    *(.58+.32*auroraMeltPool+.16*atlasCoarse);
  auroraWetSheen = max(atlasBlackIce,auroraMelt);
  float powderSeed = atlasGrain(vec2(floor(iceScratchCell),11.));
  float powderTrack = (1.-atlasBlackIce)*smoothstep(.80,.92,powderSeed)
    * (1.-smoothstep(.06,.30+iceScratchAA,abs(fract(iceScratchCell)-.5)))
    * (1.-smoothstep(.15,.55,iceScratchAA))
    * smoothstep(.25,1.1,sin(station*.061+powderSeed*41.)+.5*sin(station*.017+powderSeed*97.));
  diffuseColor.rgb *= mix(vec3(1.),vec3(.40,.47,.52),auroraMelt);
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.34,.42,.49),powderTrack*.42);
  // Existing reflector posts alternate sides every bay. Keep short ice glints off the center lanes.
  float atlasReflectorBay = floor(station / ${CLASSIC_BEACON_SPACING_M.toFixed(1)} + .5);
  float reflectorSide = 2.*mod(atlasReflectorBay, 2.)-1.;
  float reflectorAlong = station-atlasReflectorBay*${CLASSIC_BEACON_SPACING_M.toFixed(1)};
  float reflectorRim = smoothstep(.79,.986,.5+reflectorSide*(atlasUV.x-.5));
  float reflectorBlur = min(fwidth(station),2.4);
  float reflectorStreak = (1.-smoothstep(1.0,6.2+reflectorBlur,abs(reflectorAlong+1.35)))
    * (1.-smoothstep(.55,1.8,reflectorBlur));
  atlasRoadAmber = reflectorStreak*reflectorRim*(.09+.24*auroraMelt+.43*atlasBlackIce)*(.88+.24*atlasFine);
  // Ordinary wet tarmac through the fir bend. The current ice sectors and
  // driving surface stay unchanged; the dull road remains legible far ahead.
  float auroraBendSpan=smoothstep(2980.,3120.,station)*(1.-smoothstep(3610.,3840.,station));
  float auroraBendWick = atlasUV.x*76. + 1.3*sin(station*.057+atlasUV.x*11.);
  float auroraBendFade = 1.-smoothstep(.45,1.7,fwidth(auroraBendWick));
  if (auroraBendSpan > 0.) {
    float auroraBendStreak=.5+.5*sin(auroraBendWick);
    float auroraBendDrainage = .52+.24*sin(station*.051+atlasUV.x*18.)
      +.20*sin(station*.019-atlasUV.x*31.);
    float auroraBendCrown = 1.-.40*smoothstep(.77,.991,abs(atlasUV.x*2.-1.));
    auroraBendWet=auroraBendSpan*(1.-atlasBlackIce)*auroraBendCrown
      *(.38+.30*auroraBendDrainage+.30*auroraBendStreak*auroraBendFade);
    diffuseColor.rgb *= mix(vec3(1.),vec3(.60,.69,.76),auroraBendWet);
  }
  const float auroraGalleryFrom=${AURORA_GALLERY_BAYS.from.toFixed(1)};
  const float auroraGalleryTo=${AURORA_GALLERY_BAYS.to.toFixed(1)};
  const float auroraGallerySpacing=${AURORA_GALLERY_BAYS.spacing.toFixed(1)};
  float auroraGalleryAA=clamp(fwidth(station),.05,2.);
  float auroraGalleryMask=smoothstep(0.,7.,min(station-auroraGalleryFrom,auroraGalleryTo-station));
  if(auroraGalleryMask > 0.) {
    float auroraBayStart=auroraGalleryFrom+auroraGallerySpacing*floor((station-auroraGalleryFrom)/auroraGallerySpacing);
    float auroraBayEnd=min(auroraBayStart + auroraGallerySpacing, auroraGalleryTo);
    float auroraLampDistance=abs(station-(auroraBayStart+auroraBayEnd)*.5);
    float auroraLampPool=(1.-smoothstep(1.5,8.+auroraGalleryAA,auroraLampDistance)) *
      (1.-smoothstep(.9,2.,auroraGalleryAA));
    auroraGallerySpill=auroraGalleryMask*auroraLampPool*smoothstep(.72,.97,atlasUV.x)*(.86+.24*atlasFine);
    diffuseColor.rgb+=vec3(.052,.024,.008)*auroraGallerySpill;
  }
}
`;

/** Follows three's light accumulation. */
export const AURORA_ICE_GLARE = `
if (auroraWetSheen > 0.0) {
  // Keep the weak highlights and lamp cues. Uncompressed direct sheen on glossy
  // ice or wet asphalt is what paints a white patch across the near lanes.
  float lakeIcePeak=max(reflectedLight.directSpecular.r,
    max(reflectedLight.directSpecular.g,reflectedLight.directSpecular.b));
  const float lakeIceKnee=.095;
  const float lakeIceShoulder=.115;
  float lakeIceExcess=max(0.0,lakeIcePeak-lakeIceKnee);
  float lakeIceSoft=min(lakeIcePeak,lakeIceKnee+
    lakeIceShoulder*lakeIceExcess/(lakeIceShoulder+lakeIceExcess));
  reflectedLight.directSpecular *= mix(1.0,lakeIceSoft/max(lakeIcePeak,.0001),auroraWetSheen);
}
`;

/** Follows the shared roughness map. */
export const AURORA_ROAD_ROUGHNESS = `
roughnessFactor = mix(roughnessFactor,.36,auroraMelt*.72);
roughnessFactor = mix(roughnessFactor,.20,atlasBlackIce*.91);
roughnessFactor = mix(roughnessFactor,.43,atlasIceScratch*.64);
roughnessFactor = mix(roughnessFactor,.61,auroraBendWet*.7);
`;
