import { DoubleSide, MeshBasicMaterial, type PointsMaterial } from 'three';

/** Shape particles inside their existing sprite draw; there are no textures or new buffer updates. */
export function styleVolcanicParticle(material: PointsMaterial, kind: 'ash' | 'ember', emberClock?: {value:number}): void {
  material.customProgramCacheKey = () => `volcanic-${kind}-shape-v${emberClock?2:1}`;
  material.onBeforeCompile = shader => {
    if (emberClock) {
      shader.uniforms.atlasEmberClock = emberClock;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 atlasEmberDrift; uniform float atlasEmberClock;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float emberIndex = atlasEmberDrift.z;
          float emberAge = fract(atlasEmberClock / (2.8 + mod(emberIndex,5.)*.29) + emberIndex*.61803398875);
          float emberClimb = 1. - (1.-emberAge)*(1.-emberAge);
          float emberWind = (6. + 1.5*sin((emberIndex+1.)*2. + emberAge*12.)) * emberAge;
          transformed.xz += atlasEmberDrift.xy * emberWind;
          transformed.y += emberClimb * (10. + mod(emberIndex,8.));
        `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_particle_fragment>', `
      #include <map_particle_fragment>
      vec2 volcanoSprite = (gl_PointCoord - 0.5) * 2.0;
      ${kind === 'ash' ? `
        vec2 volcanoDrift = vec2(volcanoSprite.x + 0.22 * volcanoSprite.y, volcanoSprite.y * 1.15);
        float volcanoRadius = length(volcanoDrift);
        float volcanoCoverage = 1.0 - smoothstep(0.13, 0.94, volcanoRadius);
      ` : `
        vec2 volcanoCore = vec2(volcanoSprite.x * 1.23 - 0.19 * volcanoSprite.y, volcanoSprite.y * 0.92);
        float volcanoRadius = length(volcanoCore);
        float volcanoCoverage = 1.0 - smoothstep(0.19, 0.92, volcanoRadius);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.67, 0.22),
          0.42 * (1.0 - smoothstep(0.05, 0.48, volcanoRadius)));
      `}
      diffuseColor.a *= volcanoCoverage;
    `);
  };
}

/** Preserve the current single depth-tested quad; fade the silhouette and warm ripples to clear edges. */
export function createVolcanicHeatMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color:'#ee7c38',transparent:true,opacity:.08,depthWrite:false,side:DoubleSide,
    forceSinglePass:true, // A plane never shows both faces at one pixel.
  });
  styleVolcanicHeat(material);
  return material;
}

export function styleVolcanicHeat(material: MeshBasicMaterial): void {
  material.customProgramCacheKey = () => 'volcanic-heat-shape-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 volcanoHeatUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvolcanoHeatUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 volcanoHeatUv;')
      .replace('#include <alphamap_fragment>', `
        #include <alphamap_fragment>
        vec2 volcanoUv = volcanoHeatUv - 0.5;
        float volcanoCurtain = 1.0 - smoothstep(0.13, 0.49, length(volcanoUv * vec2(1.0, 1.04)));
        float volcanoRipple = 0.66 + 0.27 * sin(volcanoUv.y * 29.0 + sin(volcanoUv.x * 11.0));
        float volcanoCoverage = volcanoCurtain * volcanoRipple;
        diffuseColor.a *= volcanoCoverage;
      `);
  };
}
