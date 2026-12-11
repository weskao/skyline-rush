import type { MeshStandardMaterial } from 'three';

/** Weathered strata and moss on the existing opaque island draw. */
export function shadeSkyfallIslandStone(material: MeshStandardMaterial): void {
  const varyings = 'varying vec3 vSkyfallStone;\nvarying float vSkyfallStoneRim;\n';
  material.customProgramCacheKey = () => 'skyfall-island-lithology-v2';
  material.onBeforeCompile = shader => {
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec4 stonePoint = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        stonePoint = instanceMatrix * stonePoint;
      #endif
      vSkyfallStone = stonePoint.xyz;
      // The shared cone is flipped: model-space -Y is the exposed turf rim.
      vSkyfallStoneRim = 1.0 - smoothstep(-.82, -.49, position.y);
    `);
    shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vSkyfallStone;
      float bend = sin(dot(p.xz, vec2(.086,.119)));
      float strataBand = (p.y + 2.67 * bend) * .179
        + .24*sin(p.y*.116+p.x*.083);
      float strataFootprint = fwidth(strataBand);
      float breaks = smoothstep(-.62,.73,sin(p.y*.117+dot(p.xz,vec2(.246,-.192))));
      float bed = (1.0 - smoothstep(.03, .21, abs(fract(strataBand) - .5)))
        * (1.0 - smoothstep(.08,.48,strataFootprint)) * (.23+.77*breaks);
      float fracturePhase = dot(p.xz,vec2(.178,.122)) + .27*sin(p.y*.31+p.z*.129);
      float fractureFootprint = fwidth(fracturePhase);
      float fracture = (1.0 - smoothstep(.019,.105,abs(fract(fracturePhase)-.5)))
        * (1.0 - smoothstep(.095,.45,fractureFootprint));
      float rimMoss = vSkyfallStoneRim * smoothstep(.23,.81,.48+.42*bend);
      vec3 limestone = diffuseColor.rgb * (1.02 - .23*bed - .24*fracture)
        + vec3(.09,.084,.066) * (.75-.30*bed);
      diffuseColor.rgb = mix(limestone, vec3(.105,.162,.067), rimMoss*.63);
    `);
  };
}
