import type { MeshStandardMaterial } from 'three';
import type { VfxQuality } from './vfx-settings.ts';
import { classicRoadRoute } from './classic-road-routes.ts';
import { CANYON_INLAND_ROCK_CUTS } from './canyon-mesa-scenery.ts';
import { CANYON_NOISE_GLSL } from './canyon-road-wear.ts';

const canyonRoute = classicRoadRoute('canyon')!;
const cutMasks = CANYON_INLAND_ROCK_CUTS.map(([from,to])=>{
  const a=-canyonRoute.point(from)[1], b=-canyonRoute.point(to)[1];
  return `(smoothstep(${(a-15).toFixed(2)},${(a+70).toFixed(2)},-p.z)*(1.-smoothstep(${(b-70).toFixed(2)},${(b+15).toFixed(2)},-p.z)))`;
});

export const canyonRockDetail = (quality: VfxQuality) => quality === 'high' ? 1 : quality === 'medium' ? .65 : 0;

/** Use the shared opaque shader, with stronger weathering only on Canyon's finite near cliffs. */
export function applyCanyonLithicPatina(material: MeshStandardMaterial, strength: {value:number}) {
  applyRockPatina(material,strength,false,true);
}

/** Baked palette remains visible on Low. Instanced positions exclude the moving render origin. */
export function applyCanyonRockPatina(material: MeshStandardMaterial, strength: {value:number}, mask = false) {
  applyRockPatina(material,strength,mask,false);
}

/** Reuse the three rock materials and restore the stock shader in Endless. */
export function setCanyonRoadsidePatina(layers: readonly {material:MeshStandardMaterial}[],
  strength: {value:number}, authored: boolean, previousAuthored: boolean): void {
  if(authored===previousAuthored)return;
  for(const {material} of layers.slice(0,3)){
    applyRockPatina(material,strength,false,authored,authored);
    material.needsUpdate=true; // Invalidate only the program variant, not the mesh or material.
  }
}

function applyRockPatina(material: MeshStandardMaterial, strength: {value:number}, mask: boolean, lithic: boolean, entryCuts=false) {
  material.customProgramCacheKey = () => entryCuts ? 'canyon-entry-cut-weathering-v3' : lithic ? 'canyon-escarpment-lithic-v4'
    : mask ? 'canyon-sandstone-patina-v9-landing' : 'canyon-sandstone-patina-v4';
  const varying = 'varying vec3 vCanyonStone;' + (mask ? ' varying float vCanyonPatinaMask; varying float vCanyonFractureFace;' : '');
  const detail = mask ? 'atlasSandstoneDetail * vCanyonPatinaMask' : 'atlasSandstoneDetail';
  const near = mask || lithic;
  const worldFace = near ? '' : `
          // Broad stains run obliquely across the repeated baked courses.
          float canyonLithicFace = .52 + .22*sin(dot(p,vec3(.072,.028,-.049))
            + .95*sin(p.y*.078+p.z*.038)) + .19*sin(p.x*.106-p.y*.12+p.z*.071);
          vec3 canyonNaturalStone = mix(vec3(.226,.095,.052),vec3(.408,.211,.122),canyonLithicFace);
          diffuseColor.rgb = mix(diffuseColor.rgb, canyonNaturalStone, canyonPatinaStrength * .61);
  `;
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasSandstoneDetail = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + varying + (mask ? ' attribute float atlasPatinaMask; attribute float atlasFractureFace;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${mask ? 'vCanyonPatinaMask = atlasPatinaMask; vCanyonFractureFace = atlasFractureFace;' : ''}
        #ifdef USE_INSTANCING
          vCanyonStone = (instanceMatrix * vec4(position, 1.)).xyz;
        #else
          vCanyonStone = position;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + varying + ' uniform float atlasSandstoneDetail;' + (near ? CANYON_NOISE_GLSL : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${mask ? `
        float canyonFractureStrength = atlasSandstoneDetail * vCanyonFractureFace;
        canyonFractureStrength = min(canyonFractureStrength, atlasSandstoneDetail);
        if (canyonFractureStrength > 0.) {
          // Uneven pockets and lighter aggregate on the existing exposed ends.
          vec3 chip = vCanyonStone;
          float chipWarp = .19*sin(dot(chip,vec3(3.2,5.9,-2.3)))
            + .11*sin(dot(chip,vec3(5.4,-8.7,3.1)));
          float chipPhase = dot(chip,vec3(.83,.62,-.67))+chipWarp;
          float fractureAA = fwidth(chipPhase);
          float fractureFade = 1.-smoothstep(.09,.37,fractureAA);
          float chipCell = floor(chipPhase+.5);
          float chipOffset = abs(fract(chipPhase+.5)-.5);
          float chipTear = sin(dot(chip,vec3(1.9,-2.4,1.3))+chipCell*12.373);
          float crackedFace = (1.-smoothstep(.015,.054+fractureAA,chipOffset))
            * smoothstep(-.48,.73,chipTear);
          float wornFacet = sin(dot(chip,vec3(2.48,-4.07,2.06))+chipWarp*2.21)
            * sin(dot(chip,vec3(1.17,3.49,2.67))-chipWarp);
          diffuseColor.rgb *= 1.+canyonFractureStrength*fractureFade*(.23*wornFacet-.51*crackedFace);
          float landingCut = step(1.5, vCanyonFractureFace);
          if (landingCut > 0.) {
            // Broad irregular recesses break the flat pale edge without faking missing collision.
            float landingPhase = dot(chip,vec3(.52,1.38,-.47)) + 2.3*chipWarp + .31*chipTear;
            float landingDetail = 1.-smoothstep(.28,1.32,fwidth(landingPhase));
            float landingPocket = smoothstep(-.53,.68,sin(landingPhase)+.31*wornFacet);
            diffuseColor.rgb *= vec3(1.) - vec3(.29,.34,.39) *
              (canyonFractureStrength * landingCut * landingDetail * landingPocket);
          }
        }` : ''}
        float canyonPatinaStrength = ${detail};
        if (canyonPatinaStrength > 0.) {
          vec3 p = vCanyonStone;
          ${worldFace}
          ${mask ? `
          // Wind and runoff break the rock course into broad irregular patches.
          float canyonCourseBend = sin(p.y*.113 + p.x*.078 - p.z*.174);
          float canyonCourseWear = .24 + .76*smoothstep(-.62,.64,
            .65*canyonCourseBend + .35*sin(p.y*.227+p.z*.079+p.x*.064));
          ` : ''}
          ${lithic ? `
          // Oxide staining drifts in world space, so adjacent reusable blocks differ.
          float lithicWarp = 1.6*sin(p.y*.174-p.x*.112+p.z*.092)
            + .98*sin(dot(p,vec3(.087,.31,-.063)));
          float canyonOxidePatch = sin(dot(p,vec3(.18,.33,-.115)) + lithicWarp)
            * sin(dot(p,vec3(.19,-.145,.26)));
          float canyonLithicMottle = smoothstep(-.66,.59,canyonOxidePatch);
          vec3 matrixStone = mix(vec3(.147,.069,.045),vec3(.362,.185,.116),canyonLithicMottle);
          diffuseColor.rgb = mix(diffuseColor.rgb, matrixStone, canyonPatinaStrength*.63);
          ` : ''}
          ${near ? `// Sediment settles close to level: a slow dip, and beds of uneven thickness.
          float bedY = p.y + .9*sin(p.x*.031+p.z*.023) + .3*sin(p.x*.093-p.z*.071);
          float phase = bedY*1.55 + 1.5*sin(bedY*.47) + .62*sin(bedY*1.13+1.7);`
            : 'float phase = p.y*1.89 + p.z*.036 + 1.14*sin(p.x*.21+p.z*.15);'}
          float vertical = p.x*.24 + p.z*.19 + .27*sin(p.y*.27+p.x*.075-p.z*.031);
          float layers = sin(phase);
          float thin = smoothstep(.62,.94,-layers);
          float verticalAA = fwidth(vertical);
          float canyonJointSeed = fract(sin(floor(vertical+.5)*12.9898)*43758.5453);
          float seamWidth = .039 + .034*canyonJointSeed;
          float exposure = smoothstep(-.58,.38,sin(p.y*(.19+.17*canyonJointSeed)
            + p.z*.047 + canyonJointSeed*6.283));
          float canyonVerticalJoint = (1.-smoothstep(.018,seamWidth+min(.076,verticalAA),
            abs(fract(vertical+.5)-.5))) * exposure * canyonJointSeed;
          ${near ? `// Two flat noise planes: crossed sines drew fingerprint curves along the walls.
          float canyonStoneGrit = 1.7*(canyonNoise(vec2(1.15*p.x,1.15*p.y),1e5)
            + canyonNoise(vec2(1.15*p.z+17.,1.15*p.y),1e5) - 1.);
          float gritFade = 1.-smoothstep(.1,.55,1.15*max(fwidth(p.y),max(fwidth(p.x),fwidth(p.z))));`
            : `float specklePhase = dot(p,vec3(2.86,.93,-2.11));
          float canyonStoneGrit = sin(specklePhase)*sin(dot(p,vec3(.88,2.35,1.51)));
          float gritFade = 1.-smoothstep(.29,1.8,fwidth(specklePhase));`}
          // Fade the smallest detail ahead of the broader mineral seams.
          float canyonPhaseAA = fwidth(phase);
          float readability = 1.-smoothstep(.45,2.7,max(canyonPhaseAA,verticalAA));
          ${mask ? 'float canyonBandFilter = 1.-smoothstep(.22,1.12,canyonPhaseAA);' : ''}
          float shade = canyonPatinaStrength * readability;
          float canyonMineralBands = (.105*layers-.27*thin)${mask ? ' * canyonCourseWear * canyonBandFilter' : lithic ? ' * (.23 + .46*canyonLithicMottle)' : ' * .54'};
          ${lithic ? `
          float canyonSlantedFracture = canyonVerticalJoint * smoothstep(.16,.76,canyonLithicMottle);
          ` : ''}
          ${entryCuts ? `
          // Break the repeated broad layers with anchored, irregular fractures.
          // Nothing moves with the chase camera or changes the shell's footprint.
          float canyonCutWeatherWindow = max(${cutMasks[0]},${cutMasks[1]});
          float canyonCutJointPhase = dot(p,vec3(.125,.043,-.215))
            + .34*sin(dot(p,vec3(.28,.133,.093))) + .11*lithicWarp;
          float canyonCutWidth = clamp(fwidth(canyonCutJointPhase),.015,.35);
          float canyonCutWidthMask = 1.-smoothstep(.028,.074+canyonCutWidth,abs(fract(canyonCutJointPhase+.5)-.5));
          float canyonCutExposure = smoothstep(-.34,.55,sin(p.y*.465+p.z*.117+floor(canyonCutJointPhase+.5)*2.61));
          float canyonCutFracture = canyonCutWidthMask*canyonCutExposure*(1.-smoothstep(.14,.35,canyonCutWidth));
          float canyonCutStone = .5+.5*sin(dot(p,vec3(.37,.67,.34))+.5*lithicWarp);
          diffuseColor.rgb *= 1.+shade*canyonCutWeatherWindow*(.11*(canyonCutStone-.5)-.42*canyonCutFracture);
          ` : ''}
          diffuseColor.rgb *= 1. + shade*(canyonMineralBands-${lithic ? '.49*canyonSlantedFracture' : (mask ? '.39' : '.55')+'*canyonVerticalJoint'}
            + .14*canyonStoneGrit*gritFade);
          diffuseColor.rgb += shade*max(0.,layers)*vec3(.036,.013,.003)${mask ? ' * canyonCourseWear' : ' * .63'};
        }`);
  };
}
