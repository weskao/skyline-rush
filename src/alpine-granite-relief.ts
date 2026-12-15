import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, type Material } from 'three';

import type { AlpineRackFascia } from './alpine-rack-bed.ts';

const ALPINE_SLOPE_EXPOSURE = [0,.32,.94,1] as const;

export function setAlpineSlopeMask(geometry: BufferGeometry, fascia: readonly AlpineRackFascia[] = []): void {
  const count = geometry.getAttribute('position').count;
  const mask = new Float32Array(count);
  const ground = Math.min(count,geometry.userData.baseTerrainVertices);
  for (let i=0;i<ground;i++) mask[i] = ALPINE_SLOPE_EXPOSURE[i % 4]!;
  // Negative entries mark the amber rack lenses, uniquely identified
  // before the paired material multiplies the baked palette.
  const color=geometry.getAttribute('color');
  for(let i=ground;i<count;i++)
    if(color.getX(i)>4.1&&color.getY(i)>2.5&&color.getZ(i)<1.6) mask[i]=-1;
  // Values above 1 encode absolute station on the rack fascia; the
  // surrounding rock retains 0..1 and the amber lenses retain -1.
  for(const [i,a,b] of fascia){
    mask[i]=mask[i+2]=a+2;
    mask[i+1]=mask[i+3]=b+2;
  }
  geometry.setAttribute('alpineSlope',new Float32BufferAttribute(mask,1));
}

export function styleAlpineGraniteBatch(root: Group, materials: Map<string, Material>): Group {
  const bank = root.children[0];
  if (root.children.length!==1 || !(bank instanceof Mesh) ||
      !(bank.material instanceof MeshStandardMaterial) || !bank.geometry.hasAttribute('alpineSlope')) return root;
  const key = 'alpine-snow-granite';
  let granite = materials.get(key);
  if (!granite) {
    granite = bank.material.clone();
    granite.customProgramCacheKey = () => key+'-v4';
    granite.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float alpineSlope; varying vec4 alpineRock;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nalpineRock = vec4(position,alpineSlope);');
      shader.fragmentShader = `
        varying vec4 alpineRock;
        float alpineRockHash(vec2 ij) {
          return fract(52.9829189 * fract(dot(ij,vec2(.06711056,.00583715))));
        }
        float alpineRockNoise(vec2 p) {
          vec2 cell=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(alpineRockHash(cell),alpineRockHash(cell+vec2(1.,0.)),f.x),
            mix(alpineRockHash(cell+vec2(0.,1.)),alpineRockHash(cell+vec2(1.,1.)),f.x),f.y);
        }
        `+shader.fragmentShader.replace(
        '#include <color_fragment>',`
          #include <color_fragment>
          if (alpineRock.w > 1.5) {
            // Stable 3D stone courses: elevation for courses, authored station
            // for their alternating joints on both sides of a streamed seam.
            float alpineMortarPhase = alpineRock.y/.82;
            float alpineCourse = floor(alpineMortarPhase);
            float alpineStoneU = (alpineRock.w-2.)/1.90 + mod(alpineCourse,2.)*.5;
            float alpineCourseAA = clamp(fwidth(alpineMortarPhase),.003,.20);
            float alpineStoneAA = clamp(fwidth(alpineStoneU),.003,.20);
            float alpineBedJoint = 1.-smoothstep(.012,.028+alpineCourseAA,
              abs(fract(alpineMortarPhase+.5)-.5));
            float alpineHeadJoint = 1.-smoothstep(.014,.032+alpineStoneAA,
              abs(fract(alpineStoneU+.5)-.5));
            float alpineMortar = max(alpineBedJoint*(1.-smoothstep(.10,.28,alpineCourseAA)),
              alpineHeadJoint*(1.-smoothstep(.10,.28,alpineStoneAA)));
            float alpineStoneTint = alpineRockHash(vec2(floor(alpineStoneU),alpineCourse));
            diffuseColor.rgb *= vec3(1.08,1.025,1.045) *
              (1.+.145*(alpineStoneTint-.5)-.37*alpineMortar);
          } else {
          // Absolute terrain coordinates keep both sides of a streamed join identical.
          vec2 alpineSurface = vec2(dot(alpineRock.xz,vec2(.62,.47)),
            alpineRock.y + dot(alpineRock.xz,vec2(-.13,.21)));
          float alpineFold = alpineRockNoise(alpineSurface*.14);
          float alpineChip = alpineRockNoise(alpineSurface*.42+vec2(alpineFold*1.7,19.));
          float alpineFractureBreak = smoothstep(.49,.83,alpineChip+.23*alpineFold);
          float alpineVeinPhase = alpineSurface.y*.23 + alpineSurface.x*.11 + alpineFold*2.5 + alpineChip*.70;
          float alpineAntialias = fwidth(alpineVeinPhase);
          float alpineStrata = abs(fract(alpineVeinPhase + .5)-.5);
          float alpineFrac = alpineFractureBreak*(1.0-smoothstep(.026,.10+alpineAntialias,alpineStrata))*
            (1.0-smoothstep(.20,.74,alpineAntialias));
          float alpineFrost = smoothstep(.52,.80,alpineFold+.26*alpineChip)*(1.0-alpineFrac);
          vec2 alpineGritCell = alpineSurface*vec2(2.3,2.9);
          vec2 alpineGritAA = fwidth(alpineGritCell);
          float alpineGrit = (alpineRockHash(floor(alpineGritCell))-.5) *
            (1.-smoothstep(.25,1.08,max(alpineGritAA.x,alpineGritAA.y)));
          float alpineExposure = max(alpineRock.w,0.);
          diffuseColor.rgb *= 1.0 - alpineExposure*(.12+.18*alpineFrac+.18*(1.0-alpineChip)-.15*alpineGrit);
          diffuseColor.rgb += alpineExposure*alpineFrost*vec3(.078,.091,.111);
          }
        `).replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          totalEmissiveRadiance += clamp(-alpineRock.w,0.,1.)*vec3(.38,.19,.045);
        `);
    };
    materials.set(key,granite);
  }
  bank.material = granite;
  return root;
}
