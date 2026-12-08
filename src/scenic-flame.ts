import { Color, DoubleSide, FrontSide, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';

const vertexShader = `
  #include <fog_pars_vertex>
  varying vec2 vFlow;
  void main() {
    vFlow = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const flame = `
  float h = vFlow.y;
  // Hot gas rises; narrow tongues peel away higher up. The cone stays rooted.
  float phase = h * 21. - flowTime * 5.3;
  float curl = sin(vFlow.x * 31.416 + sin(phase * .67) * .64 - phase);
  float fine = sin(vFlow.x * 56.549 - phase * 1.56);
  float plume = smoothstep(-.42, .86, .65 * curl + .35 * fine);
  float fade = smoothstep(.015, .13, h) * (1. - smoothstep(.46, .98, h));
  vec3 color = mix(tint, vec3(1., .71, .20), (1. - h) * plume);
  float alpha = .78 * fade * (.22 + .78 * plume);
`;

const waterfall = `
  float h = vFlow.y;
  // Fall the streaks down a fixed sheet; no moving vertices or buffer uploads.
  float phase = h * 28. + flowTime * 3.8;
  float threads = pow(.5 + .5 * sin(vFlow.x * 71. + sin(phase) * .9), 3.);
  float foam = .5 + .5 * sin(phase + 2. * sin(vFlow.x * 16.));
  float fade = smoothstep(0., .115, vFlow.x) * (1. - smoothstep(.885, 1., vFlow.x));
  float foot = 1. - smoothstep(0., .25, h);
  vec3 color = mix(tint, vec3(.94, .97, 1.), .22 + .21 * threads + .28 * foam + .18 * foot);
  float alpha = fade * (.26 + .21 * threads + .18 * foam + .15 * foot) * smoothstep(0., .035, h);
`;

function makeFlow(tint: string, water: boolean): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { flowTime: { value: 0 }, tint: { value: new Color(tint) } }]),
    fog: true, transparent: true, depthTest: true, depthWrite: false,
    side: water ? DoubleSide : FrontSide, forceSinglePass: true,
    vertexShader,
    fragmentShader: `
      uniform float flowTime;
      uniform vec3 tint;
      varying vec2 vFlow;
      #include <fog_pars_fragment>
      void main() {
        ${water ? waterfall : flame}
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

export const createScenicFlame = (): ShaderMaterial => makeFlow('#ff6825', false);
export const createScenicWaterfall = (tint: string): ShaderMaterial => makeFlow(tint, true);
export function updateScenicFlow(material: ShaderMaterial, seconds: number, reducedMotion: boolean): void {
  material.uniforms.flowTime.value = reducedMotion || !Number.isFinite(seconds) ? 0 : seconds;
}
