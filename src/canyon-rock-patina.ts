import type { MeshStandardMaterial } from 'three';
import type { VfxQuality } from './vfx-settings.ts';

export const canyonRockDetail = (quality: VfxQuality) => quality === 'high' ? 1 : quality === 'medium' ? .65 : 0;

/** Baked palette remains visible on Low. Instanced positions exclude the moving render origin. */
export function applyCanyonRockPatina(material: MeshStandardMaterial, strength: {value:number}, mask = false) {
  material.customProgramCacheKey = () => mask ? 'canyon-sandstone-patina-v4-masked' : 'canyon-sandstone-patina-v4';
  const varying = 'varying vec3 vCanyonStone;' + (mask ? ' varying float vCanyonPatinaMask;' : '');
  const detail = mask ? 'atlasSandstoneDetail * vCanyonPatinaMask' : 'atlasSandstoneDetail';
  const worldFace = mask ? '' : `
          // Broad stains run obliquely across the repeated baked courses.
          float canyonLithicFace = .52 + .22*sin(dot(p,vec3(.072,.028,-.049))
            + .95*sin(p.y*.078+p.z*.038)) + .19*sin(p.x*.106-p.y*.12+p.z*.071);
          vec3 canyonNaturalStone = mix(vec3(.226,.095,.052),vec3(.408,.211,.122),canyonLithicFace);
          diffuseColor.rgb = mix(diffuseColor.rgb, canyonNaturalStone, canyonPatinaStrength * .61);
  `;
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasSandstoneDetail = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + varying + (mask ? ' attribute float atlasPatinaMask;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${mask ? 'vCanyonPatinaMask = atlasPatinaMask;' : ''}
        #ifdef USE_INSTANCING
          vCanyonStone = (instanceMatrix * vec4(position, 1.)).xyz;
        #else
          vCanyonStone = position;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + varying + ' uniform float atlasSandstoneDetail;')
      .replace('#include <color_fragment>', `#include <color_fragment>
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
          float phase = p.y*1.89 + p.z*.036 + 1.14*sin(p.x*.21+p.z*.15)${mask ? ' + 2.1*canyonCourseBend' : ''};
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
          float specklePhase = dot(p,vec3(2.86,.93,-2.11));
          float canyonStoneGrit = sin(specklePhase)*sin(dot(p,vec3(.88,2.35,1.51)));
          float gritFade = 1.-smoothstep(.29,1.8,fwidth(specklePhase));
          // Fade the smallest detail ahead of the broader mineral seams.
          float readability = 1.-smoothstep(.45,2.7,max(fwidth(phase),verticalAA));
          float shade = canyonPatinaStrength * readability;
          float canyonMineralBands = (.105*layers-.27*thin)${mask ? ' * canyonCourseWear' : ' * .54'};
          diffuseColor.rgb *= 1. + shade*(canyonMineralBands-${mask ? '.39' : '.55'}*canyonVerticalJoint
            + .14*canyonStoneGrit*gritFade);
          diffuseColor.rgb += shade*max(0.,layers)*vec3(.036,.013,.003)${mask ? ' * canyonCourseWear' : ' * .63'};
        }`);
  };
}
