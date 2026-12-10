import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, type Material } from 'three';

const ALPINE_SLOPE_EXPOSURE = [0,.32,.94,1] as const;

export function setAlpineSlopeMask(geometry: BufferGeometry): void {
  const count = geometry.getAttribute('position').count;
  const mask = new Float32Array(count);
  const ground = Math.min(count,geometry.userData.baseTerrainVertices);
  for (let i=0;i<ground;i++) mask[i] = ALPINE_SLOPE_EXPOSURE[i % 4]!;
  // Negative entries mark the amber rack lenses, uniquely identified
  // before the paired material multiplies the baked palette.
  const color=geometry.getAttribute('color');
  for(let i=ground;i<count;i++)
    if(color.getX(i)>4.1&&color.getY(i)>2.5&&color.getZ(i)<1.6) mask[i]=-1;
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
    granite.customProgramCacheKey = () => key+'-v2';
    granite.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float alpineSlope; varying vec4 alpineRock;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nalpineRock = vec4(position,alpineSlope);');
      shader.fragmentShader = 'varying vec4 alpineRock;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
          #include <color_fragment>
          float alpineFold = sin(dot(alpineRock.xyz,vec3(.29,.18,-.22)));
          float alpineCleat = sin(dot(alpineRock.xyz,vec3(.43,.11,-.31)) + alpineFold*1.8);
          float alpineCrag = sin(dot(alpineRock.xyz,vec3(.67,-.37,.43)) + alpineCleat*.7);
          float alpineFractureBreak = smoothstep(-.42,.65,alpineCleat + .40*alpineCrag);
          float alpineVeinPhase = dot(alpineRock.xyz,vec3(.11,.48,.15)) + alpineFold*.76 + alpineCleat*.44;
          float alpineAntialias = fwidth(alpineVeinPhase);
          float alpineStrata = abs(fract(alpineVeinPhase + .5)-.5);
          float alpineFrac = alpineFractureBreak*(1.0-smoothstep(.034,.12+alpineAntialias,alpineStrata))*
            (1.0-smoothstep(.22,.83,alpineAntialias));
          float alpineShelves = sin(dot(alpineRock.xyz,vec3(-.055,.19,.091))+alpineFold*1.5);
          float alpineFrost = smoothstep(.23,.86,alpineShelves+.41*alpineCleat)*
            (.58 + .42*alpineFractureBreak)*(1.0-alpineFrac);
          float alpineExposure = max(alpineRock.w,0.);
          diffuseColor.rgb *= 1.0 - alpineExposure*(.17+.36*alpineFrac);
          diffuseColor.rgb += alpineExposure*alpineFrost*vec3(.105,.119,.132);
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
