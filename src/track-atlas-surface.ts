import { Color, Vector2, Vector4, type MeshStandardMaterial } from 'three';
import type { VfxQuality } from './vfx-settings.ts';
import { ROAD_UV_METRES, ROAD_UV_PERIOD } from './geometry.ts';
import { CLASSIC_BEACON_SPACING_M } from './classic-gap-furniture.ts';
import { AURORA_GALLERY_BAYS } from './aurora-gallery.ts';
import { AURORA_ROAD_MIRROR_EMISSION, AURORA_ROAD_MIRROR_GLSL } from './aurora-road-mirror.ts';
import { RACE_TRACKS } from './race-tracks.ts';
import { COSMIC_DOCK_APRON_SHEEN } from './cosmic-dock-apron-sheen.ts';
import { releaseAtlasRoadSurface } from './atlas-road-surface-ownership.ts';

type Profile = readonly [tint: string, grain: number, edge: number, seam: number, damp: number, paint?: number, tireWear?: number];
const profiles: Readonly<Record<string, Profile>> = {
  canyon: ['#ad815a', .15, .23, 0, .01, 0, .32],
  aurora: ['#bddef2', .10, .21, 0, .075],
  taipei: ['#68727a', .14, .07, 0, .025],
  alpine: ['#aebfc7', .12, .22, 0, .03],
  coastal: ['#6e939c', .11, .14, 0, .095],
  cosmic: ['#6178a9', .09, .07, .19, .035],
  'dune-weathered-pavement': ['#ad784e', .115, .35, .01, 0, .66],
};
type HookState = {
  original: MeshStandardMaterial['onBeforeCompile'];
  key: MeshStandardMaterial['customProgramCacheKey'];
  pigment: { value: Color };
  style: { value: Vector4 };
  paint: { value: number };
  wear: { value: number };
  ice: { value: Vector2 }; auroraClock: { value: Vector2 };
  dust: { value: number };
  orbitalSheen: { value: number };
  orbitalDock: { value: Vector2 };
  orbitalWorldTour: boolean;
  coastalWet: { value: Vector2 };
  id: string;
};
const live = new WeakMap<MeshStandardMaterial, HookState>();
const [firstIce, secondIce] = RACE_TRACKS.aurora.sections.filter(section => section.type === 'ice');
const auroraIceRanges = new Vector4(firstIce?.from ?? 0, firstIce?.to ?? 0,
  secondIce?.from ?? 0, secondIce?.to ?? 0);

const hyperdrive = RACE_TRACKS.cosmic.sections.find(section => section.type === 'boost-tunnel');

const roadNoise = AURORA_ROAD_MIRROR_GLSL + `
varying vec2 vAtlasRoadUV;
uniform vec3 atlasGroundTint;
uniform vec4 atlasRoadStyle;
uniform float atlasRoadPaintStrength;
uniform float atlasRoadTireWear;
uniform float atlasRoadDustClock;
uniform float atlasOrbitalSheen;
uniform vec2 atlasOrbitalDockOrigin;
uniform vec2 atlasRoadIceOrigin;
uniform vec2 atlasCoastalWetOrigin;
uniform vec4 atlasRoadIceRanges;
float atlasGrain(vec2 cell) {
  return fract(52.9829189 * fract(dot(cell, vec2(.06711056,.00583715))));
}
`;

const roadColor = `
#include <color_fragment>
// The ribbon's longitudinal UV wraps by whole tile lengths as chunks stream.
vec2 atlasUV = vec2(vAtlasRoadUV.x,fract(vAtlasRoadUV.y));
float atlasEnds=smoothstep(0.,.06,atlasUV.y)*(1.-smoothstep(.94,1.,atlasUV.y));
float atlasEdge=smoothstep(.74,1.,abs(2.*atlasUV.x-1.));
float atlasFine=(atlasGrain(floor(atlasUV*vec2(220.,93.)))-.5)*atlasEnds;
float atlasCoarse=(atlasGrain(floor(atlasUV*vec2(19.,9.)))-.5)*atlasEnds;
float atlasShoulder = atlasEdge*atlasRoadStyle.y*(.7 + .6*atlasCoarse);
float atlasSeam = max(1.-smoothstep(.008,.015,min(atlasUV.y,1.-atlasUV.y)),
  1.-smoothstep(.008,.016,abs(atlasUV.x-.5)));
diffuseColor.rgb *= 1. + atlasRoadStyle.x*(atlasFine*.78+atlasCoarse*.45) - atlasRoadStyle.z*atlasSeam;
diffuseColor.rgb = mix(diffuseColor.rgb,atlasGroundTint,atlasShoulder);
float coastalDampFilm = 0.;
if (atlasCoastalWetOrigin.y > .5) {
  float coastalWetStation = vAtlasRoadUV.y * ${ROAD_UV_METRES.toFixed(1)} + atlasCoastalWetOrigin.x;
  float wetSpan = smoothstep(4710.,4855.,coastalWetStation) *
    (1.-smoothstep(6430.,6570.,coastalWetStation));
  if (wetSpan > 0.) {
    // Long saline streaks pool beside the seaside verge without covering the lane paint.
    float wetRibbon = .5 + .5*sin(coastalWetStation*.052+atlasUV.x*17.
      + .62*sin(coastalWetStation*.015-atlasUV.x*43.));
    float seaward = smoothstep(.34,.86,atlasUV.x);
    float wetGrit = .88+.16*atlasCoarse+.13*atlasFine;
    float spillStreak = .5+.5*sin(atlasUV.x*67. + .95*sin(coastalWetStation*.017));
    float channels = smoothstep(.40,.86,spillStreak);
    coastalDampFilm = wetSpan * wetGrit * (.36 + .64*seaward) *
      (.43 + .57*smoothstep(.29,.75,wetRibbon)) * (.58+.42*channels);
    diffuseColor.rgb *= mix(vec3(1.),vec3(.62,.69,.71),coastalDampFilm);
  }
  // Short red and chalk kerb panels are painted on the existing seaward
  // shoulder. Their absolute phase does not drift across UV rebases.
  float coastalKerbSpan=max(
    smoothstep(1200.,1224.,coastalWetStation)*(1.-smoothstep(1840.,1864.,coastalWetStation)),max(
    smoothstep(3020.,3044.,coastalWetStation)*(1.-smoothstep(4580.,4604.,coastalWetStation)),
    smoothstep(4740.,4764.,coastalWetStation)*(1.-smoothstep(6520.,6544.,coastalWetStation))));
  float coastalKerbPhase=sin(coastalWetStation*.78539816);
  float coastalKerbAA=clamp(fwidth(coastalKerbPhase),.06,.78);
  float coastalKerbAcross=smoothstep(.963,.974,atlasUV.x)*(1.-smoothstep(.991,.999,atlasUV.x));
  float coastalChalk=smoothstep(-coastalKerbAA,coastalKerbAA,coastalKerbPhase);
  vec3 coastalKerbTint=mix(vec3(.36,.069,.045),vec3(.66,.60,.49),coastalChalk);
  float coastalKerbGrain=.83+.21*atlasCoarse+.21*atlasFine;
  diffuseColor.rgb=mix(diffuseColor.rgb,coastalKerbTint*coastalKerbGrain,
    coastalKerbSpan*coastalKerbAcross*(1.-smoothstep(.015,.041,fwidth(atlasUV.x))));
}
float atlasBlackIce = 0.;
float atlasLakeIceGlare = 0.;
float atlasIceScratch = 0.;
float atlasRoadAmber = 0.;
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
  // Existing reflector posts alternate sides every bay. Keep short ice glints off the center lanes.
  float atlasReflectorBay = floor(station / ${CLASSIC_BEACON_SPACING_M.toFixed(1)} + .5);
  float reflectorSide = 2.*mod(atlasReflectorBay, 2.)-1.;
  float reflectorAlong = station-atlasReflectorBay*${CLASSIC_BEACON_SPACING_M.toFixed(1)};
  float reflectorRim = smoothstep(.79,.986,.5+reflectorSide*(atlasUV.x-.5));
  float reflectorBlur = min(fwidth(station),2.4);
  float reflectorStreak = (1.-smoothstep(1.0,6.2+reflectorBlur,abs(reflectorAlong+1.35)))
    * (1.-smoothstep(.55,1.8,reflectorBlur));
  atlasRoadAmber = reflectorStreak*reflectorRim*(.09+.43*atlasBlackIce)*(.88+.24*atlasFine);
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
float orbitalPlateGloss = 0.;
float orbitalPlateLight = 0.;
float orbitalDockGlint = 0.;
float hyperdriveGlint = 0.;
float orbitalReflection = 0.;
if (atlasOrbitalSheen > 0.) {
  // Two staggered plate seams per 24 m UV tile. This repeats exactly across
  // streaming rebases and fades before the near joints can flicker.
  vec2 plate = vAtlasRoadUV * vec2(5., 2.);
  vec2 plateAA = clamp(fwidth(plate), vec2(.003), vec2(.4));
  plate.y += .5 * mod(floor(plate.x), 2.);
  vec2 plateEdge = abs(fract(plate + .5) - .5);
  vec2 plateGroove = 1.-smoothstep(vec2(.006,.006),vec2(.020,.020)+plateAA,plateEdge);
  float plateFade = 1.-smoothstep(.055,.23,max(plateAA.x,plateAA.y));
  float orbitalPlateJoint = max(plateGroove.x,plateGroove.y) * plateFade;
  vec2 brushed = vAtlasRoadUV * vec2(294., 12.);
  float brushFade = 1.-smoothstep(.45,1.12,max(fwidth(brushed.x),fwidth(brushed.y)));
  float brush = (atlasGrain(floor(brushed))-.5)*brushFade;
  float plateTint = .5+.5*sin(floor(plate.x)*9.27 + mod(floor(plate.y),8.)*1.570796);
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.124,.124,.157),.47*atlasOrbitalSheen);
  diffuseColor.rgb *= 1.+atlasOrbitalSheen*(.15*(plateTint-.5)*plateFade+.18*brush-.49*orbitalPlateJoint);
  orbitalPlateGloss = (.11+.04*plateTint)*(1.-.8*orbitalPlateJoint)*atlasOrbitalSheen;
  // Static spill from the orbital shoulder emitters. On the World Tour
  // ribbon v advances by one every 24 m, so two pulses align to its 12 m bays.
  // The center lanes stay dark; no reflected scene, texture or draw is needed.
  float flank = abs(vAtlasRoadUV.x - .5)*2.;
  float shoulder = smoothstep(.51,.96,flank);
  float plane = abs(fract(vAtlasRoadUV.y * 2.) - .5);
  float filterWidth = clamp(fwidth(vAtlasRoadUV.y * 2.),.012,.22);
  float lamp = (1.-smoothstep(.07,.30+filterWidth,plane)) * (1.-smoothstep(.16,.48,filterWidth));
  diffuseColor.rgb += vec3(.124,.044,.228)*atlasOrbitalSheen*shoulder*(.36 + .64*lamp);
  orbitalPlateLight = atlasOrbitalSheen*shoulder*lamp*(1.-.65*orbitalPlateJoint);
  if (atlasOrbitalDockOrigin.y > .5) {
    float orbitalDockStation = vAtlasRoadUV.y * ${ROAD_UV_METRES.toFixed(1)} + atlasOrbitalDockOrigin.x;
    float orbitalStation = orbitalDockStation;
    // Elongated, muted rail glints on the station's open deck, not a reflection pass.
    if(orbitalStation>1230. && orbitalStation<2080.){
      float frontageSpan=smoothstep(1230.,1380.,orbitalStation)*(1.-smoothstep(1900.,2080.,orbitalStation));
      float frontageFlank=smoothstep(.43,.64,flank)*(1.-smoothstep(.79,.99,flank));
      float frontagePulse=1.-smoothstep(.055,.31+filterWidth,abs(fract(vAtlasRoadUV.y*2.+.14)-.5));
      float frontageSheen=frontageSpan*frontageFlank*(.18+.82*frontagePulse)*(1.-.65*orbitalPlateJoint);
      diffuseColor.rgb+=vec3(.086,.054,.147)*frontageSheen;
      orbitalPlateGloss+=.075*frontageSheen;
      orbitalPlateLight+=.31*frontageSheen;
    }
    // Violet spill under the right-hand service approach; the central racing line stays dark.
    float orbitalServiceApproach = smoothstep(3520.,3710.,orbitalStation)*(1.-smoothstep(4660.,4880.,orbitalStation));
    float orbitalServiceSide = smoothstep(.65,.88,vAtlasRoadUV.x)*(1.-smoothstep(.90,1.,vAtlasRoadUV.x));
    float orbitalServiceSheen = orbitalServiceApproach*orbitalServiceSide*(.18+.82*lamp)*(1.-.55*orbitalPlateJoint);
    diffuseColor.rgb += vec3(.077,.062,.124)*orbitalServiceSheen;
    orbitalPlateLight += .84*orbitalServiceSheen;
    // A pair of soft static streaks under each existing overhead rib. Keep
    // the darker centre lane and fade before the tunnel shell opens.
    const float hyperdriveFrom = ${(hyperdrive?.from ?? 0).toFixed(1)};
    const float hyperdriveTo = ${(hyperdrive?.to ?? 0).toFixed(1)};
    float hyperdriveInside = smoothstep(0.,11.,min(orbitalStation-hyperdriveFrom,hyperdriveTo-orbitalStation));
    float hyperdriveBay = abs(mod(orbitalStation-hyperdriveFrom,24.)-12.);
    float hyperdriveAA = clamp(fwidth(orbitalStation),.05,2.);
    float hyperdriveLamp = (1.-smoothstep(.8,5.8+hyperdriveAA,hyperdriveBay))
      * (1.-smoothstep(.8,2.,hyperdriveAA));
    float hyperdriveLateral = abs(abs(vAtlasRoadUV.x-.5)-.327);
    float hyperdriveStripe = 1.-smoothstep(.021,.108,hyperdriveLateral);
    hyperdriveGlint = hyperdriveInside*hyperdriveLamp*hyperdriveStripe*(1.-.6*orbitalPlateJoint);
    diffuseColor.rgb += vec3(.063,.036,.108)*hyperdriveGlint;
    orbitalPlateGloss += .12*hyperdriveGlint;
    if(hyperdriveInside > 0.){
      // Broken reflection ribbons sit under the outer fixtures, not on
      // the center line. Fixed phase aligns with the same 24 m roof bays.
      float reflectionFlank=abs(vAtlasRoadUV.x-.5);
      // A soft residual tail joins the long strokes without brightening the
      // center lane. The highest reflection still sits under each roof rib.
      float reflectionLength=(.11+.89*(1.-smoothstep(3.6,11.8+hyperdriveAA,hyperdriveBay)))
        * (1.-smoothstep(.8,2.,hyperdriveAA));
      float reflectionRibbon=max(1.-smoothstep(.016,.064,abs(reflectionFlank-.284)),
        .78*(1.-smoothstep(.016,.058,abs(reflectionFlank-.400))));
      orbitalReflection=hyperdriveInside*reflectionLength*reflectionRibbon*(1.-.75*orbitalPlateJoint);
      diffuseColor.rgb+=vec3(.113,.057,.184)*orbitalReflection;
      orbitalPlateGloss+=.16*orbitalReflection;
    }
    ${COSMIC_DOCK_APRON_SHEEN}
  }
}
if (atlasRoadTireWear > 0.) {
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
}
if (atlasRoadDustClock>=0. && atlasEdge>.005) {
  // Sand ripples slide along the edge in the existing opaque material.
  // Integer periods keep the wrap smooth as the road is rebased.
  float atlasWind=sin(6.283185*(atlasUV.y*2.+atlasUV.x*.72)-atlasRoadDustClock*.87
    +.82*sin(6.283185*(atlasUV.y*3.-atlasUV.x*.4)+atlasRoadDustClock*.51));
  float atlasDust=smoothstep(.44,.96,atlasWind);
  diffuseColor.rgb=mix(diffuseColor.rgb,atlasGroundTint,atlasEdge*atlasRoadStyle.y*atlasDust*.30);
}

if (atlasRoadPaintStrength > 0.0) {
  // Fine, anti-aliased grit avoids coarse squares or distant shimmer.
  vec2 atlasPebbleCell = vAtlasRoadUV * vec2(960.,670.);
  float atlasGritClamp = 1.-smoothstep(.48,1.4,max(fwidth(atlasPebbleCell.x),fwidth(atlasPebbleCell.y)));
  diffuseColor.rgb *= 1. + .16*(atlasGrain(floor(atlasPebbleCell))-.5)*atlasGritClamp;
  // Chalk pairs and verge lines in the Dune art board. Fade the stripes
  // before they merge below a pixel without widening the road.
  float atlasStripe = abs(atlasUV.x-.5);
  float atlasPaintPixel = fwidth(vAtlasRoadUV.x);
  float atlasPaintAA = clamp(atlasPaintPixel * .55,.0004,.006);
  float atlasPaintedCenter = 1.-smoothstep(.0028,.0028+atlasPaintAA,abs(atlasStripe-.012));
  float atlasPaintedEdge = 1.-smoothstep(.0038,.0038+atlasPaintAA,abs(atlasStripe-.462));
  float atlasWear = .81 + .25 * atlasCoarse + .16 * atlasFine;
  float atlasPaint = atlasRoadPaintStrength * atlasWear *
    max(atlasPaintedCenter,atlasPaintedEdge*.81) * (1.-smoothstep(.007,.025,atlasPaintPixel));
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.65,.59,.49),atlasPaint);
}
`;

/** Existing PBR material and draw, with no new textures, GLB files or objects. */
export function setAtlasRoadSurface(material: MeshStandardMaterial, trackId: string, quality: VfxQuality,
  visualTime = -1, iceStation = NaN, worldTourUVStart = NaN): boolean {
  const profile = quality !== 'low' && Object.hasOwn(profiles,trackId) ? profiles[trackId] : undefined;
  let state = live.get(material);
  const dust = trackId==='canyon' && Number.isFinite(visualTime) ? visualTime : -1;
  const ice = trackId==='aurora' && Number.isFinite(iceStation);
  const origin = ice ? Math.floor(iceStation / ROAD_UV_PERIOD) * ROAD_UV_PERIOD : 0;
  const mirror = ice && Number.isFinite(visualTime) && visualTime >= 0 ? quality==='high'?1:quality==='medium'?.65:0 : 0;
  const tourUV = Number.isFinite(worldTourUVStart);
  const coastal = tourUV && trackId==='coastal';
  const orbital = tourUV && trackId==='cosmic';
  const tourTile = tourUV ? Math.floor(worldTourUVStart / ROAD_UV_METRES) * ROAD_UV_METRES : 0;
  if(state){
    state.dust.value=dust;state.ice.value.set(origin,ice ? 1 : 0);state.auroraClock.value.set(mirror ? visualTime : 0,mirror);
    state.coastalWet.value.set(coastal ? tourTile : 0,coastal ? 1 : 0);
    state.orbitalDock.value.set(orbital ? tourTile : 0,orbital ? 1 : 0);
    state.orbitalWorldTour ||= orbital;
  }
  if (state?.id === trackId && profile) return false;
  if (!profile) return releaseAtlasRoadSurface(material,state,live);
  const [color, grain, edge, seam, damp, paint = 0, tireWear = 0] = profile;
  if (state) {
    state.id = trackId;
    state.pigment.value.set(color);
    state.style.value.set(grain,edge,seam,damp);
    state.paint.value = paint;
    state.wear.value = tireWear;
    state.orbitalSheen.value = trackId==='cosmic' ? .49 : 0;
    return false; // same GPU program, new map uniforms
  }
  state = {
    id:trackId, original:material.onBeforeCompile, key:material.customProgramCacheKey,
    pigment:{value:new Color(color)},style:{value:new Vector4(grain,edge,seam,damp)},paint:{value:paint},wear:{value:tireWear},dust:{value:dust},
    ice:{value:new Vector2(origin,ice ? 1 : 0)},auroraClock:{value:new Vector2(mirror ? visualTime : 0,mirror)},orbitalSheen:{value:trackId==='cosmic' ? .49 : 0},
    coastalWet:{value:new Vector2(coastal ? tourTile : 0,coastal ? 1 : 0)},
    orbitalDock:{value:new Vector2(orbital ? tourTile : 0,orbital ? 1 : 0)},
    orbitalWorldTour:orbital,
  };
  live.set(material,state);
  const hook = state;
  const key = hook.key.call(material);
  material.customProgramCacheKey = () => key + '|atlas-asphalt-v21';
  material.onBeforeCompile = function(shader,renderer) {
    hook.original.call(this,shader,renderer);
    shader.uniforms.atlasGroundTint = hook.pigment;
    shader.uniforms.atlasRoadStyle = hook.style;
    shader.uniforms.atlasRoadPaintStrength = hook.paint;
    shader.uniforms.atlasRoadTireWear = hook.wear;
    shader.uniforms.atlasRoadDustClock = hook.dust;
    shader.uniforms.atlasOrbitalSheen = hook.orbitalSheen;
    shader.uniforms.atlasOrbitalDockOrigin = hook.orbitalDock;
    shader.uniforms.atlasRoadIceOrigin = hook.ice;
    shader.uniforms.atlasCoastalWetOrigin = hook.coastalWet;
    Object.assign(shader.uniforms,{atlasRoadIceRanges:{value:auroraIceRanges},atlasAuroraRoadClock:hook.auroraClock});
    shader.vertexShader = 'varying vec2 vAtlasRoadUV;\n' + shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvAtlasRoadUV = uv;');
    shader.fragmentShader = roadNoise + shader.fragmentShader.replace('#include <color_fragment>',roadColor)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.24,.102,.024)*atlasRoadAmber; totalEmissiveRadiance += vec3(.065,.030,.009)*auroraGallerySpill; totalEmissiveRadiance += vec3(.032,.010,.062)*orbitalPlateLight; totalEmissiveRadiance += vec3(.061,.024,.008)*orbitalDockGlint; totalEmissiveRadiance += vec3(.083,.038,.14)*hyperdriveGlint; totalEmissiveRadiance += vec3(.105,.051,.172)*orbitalReflection;' + AURORA_ROAD_MIRROR_EMISSION)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (atlasLakeIceGlare > 0.0) {
          // Preserve the lake's weak highlights and lamp cues. Only compressed
          // direct sheen in the first ice sector caused the white roadside patch.
          float lakeIcePeak=max(reflectedLight.directSpecular.r,
            max(reflectedLight.directSpecular.g,reflectedLight.directSpecular.b));
          const float lakeIceKnee=.095;
          const float lakeIceShoulder=.115;
          float lakeIceExcess=max(0.0,lakeIcePeak-lakeIceKnee);
          float lakeIceSoft=min(lakeIcePeak,lakeIceKnee+
            lakeIceShoulder*lakeIceExcess/(lakeIceShoulder+lakeIceExcess));
          reflectedLight.directSpecular *= mix(1.0,lakeIceSoft/max(lakeIcePeak,.0001),atlasLakeIceGlare);
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-atlasRoadStyle.w*atlasEdge,0.0,1.0);
        roughnessFactor = mix(roughnessFactor,.68,coastalDampFilm*.94);
        roughnessFactor = mix(roughnessFactor,.20,atlasBlackIce*.91);
        roughnessFactor = mix(roughnessFactor,.43,atlasIceScratch*.64);
        roughnessFactor = mix(roughnessFactor,.61,auroraBendWet*.7);
        roughnessFactor = clamp(roughnessFactor-orbitalPlateGloss,0.0,1.0);
      `);
  };
  material.needsUpdate = true;
  return true;
}
