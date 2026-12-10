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

const flameVertexShader = vertexShader.replace(
  'vec4 mvPosition = modelViewMatrix * vec4(position, 1.);', `
    vec3 p = position;
    float smokeSpread = smoothstep(.34, .88, uv.y);
    // Widen only the tapering upper cone. The base still determines its bounds.
    p.xz *= 1. + smokeSpread;
    p.x += min(length(position.xz), 2.) * smokeSpread * sin(uv.y * 4.2 - flowTime * .95);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
  `).replace('varying vec2 vFlow;', 'varying vec2 vFlow; uniform float flowTime;');

const flame = `
  float h = vFlow.y;
  // Hot gas rises; narrow tongues peel away higher up. The cone stays rooted.
  float phase = h * 21. - flowTime * 5.3;
  float curl = sin(vFlow.x * 31.416 + sin(phase * .67) * .64 - phase);
  float fine = sin(vFlow.x * 56.549 - phase * 1.56);
  float plume = smoothstep(-.42, .86, .65 * curl + .35 * fine);
  float fade = smoothstep(.004, .11, h) * (1. - smoothstep(.51, .98, h));
  float cooling = smoothstep(.30, .80, h);
  vec3 hotCore = mix(tint, vec3(1., .83, .37), (1. - h) * plume);
  vec3 cooledAsh = mix(vec3(.06, .039, .031), vec3(.22, .16, .13), plume);
  vec3 color = mix(hotCore, cooledAsh, cooling);
  float alpha = fade * mix(.78 * (.22 + .78 * plume), .31 * (.4 + .6 * plume), cooling);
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

const cascadeWater = `
  float u = vFlow.x, h = vFlow.y;
  // Streamlets travel down the face independently instead of making a
  // repeating horizontal grid when viewed from the racing camera.
  float phase = h * 23. + flowTime * 3.9;
  float strand = .5 + .5 * sin(u * 37. + .7 * sin(u * 83. + h * 3.2) + .33 * sin(phase * .52));
  float foam = .5 + .5 * sin(phase + 4. * sin(u * 11. + h * 2.1) + 1.6 * sin(u * 27.));
  float density = smoothstep(0., .16, u) * smoothstep(0., .16, 1. - u);
  float mist = 1. - smoothstep(.035, .24, h);
  float shine = .28 + .34 * strand + .19 * foam + .16 * mist;
  vec3 color = mix(tint, vec3(.97, .99, 1.), shine);
  float alpha = density * (.18 + .20 * strand + .09 * foam + .17 * mist) * smoothstep(0., .10, h);
`;

const plungeMist = `
  vec2 perimeter = min(vFlow, 1. - vFlow);
  float feather = smoothstep(0., .16, perimeter.x) * smoothstep(0., .22, perimeter.y);
  float rise = vFlow.y * 12. - flowTime * 1.35;
  float curl = sin(rise + 1.8 * sin(vFlow.x * 12. + rise * .24));
  float billow = .53 + .47 * smoothstep(-.72, .9, curl);
  vec3 color = tint;
  float alpha = .19 * feather * billow * (1. - .55 * vFlow.y);
`;

function makeFlow(tint: string, water: boolean, fragment = water ? waterfall : flame): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { flowTime: { value: 0 }, tint: { value: new Color(tint) } }]),
    fog: true, transparent: true, depthTest: true, depthWrite: false,
    side: water ? DoubleSide : FrontSide, forceSinglePass: true,
    vertexShader: water ? vertexShader : flameVertexShader,
    fragmentShader: `
      uniform float flowTime;
      uniform vec3 tint;
      varying vec2 vFlow;
      #include <fog_pars_fragment>
      void main() {
        ${fragment}
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

export const createScenicFlame = (): ShaderMaterial => makeFlow('#ff6825', false);
export const createScenicWaterfall = (tint: string, mode: 'sheet' | 'cascade' = 'sheet'): ShaderMaterial =>
  makeFlow(tint, true, mode === 'cascade' ? cascadeWater : waterfall);
export const createScenicMist = (tint: string): ShaderMaterial => makeFlow(tint, true, plungeMist);
export function updateScenicFlow(material: ShaderMaterial, seconds: number, reducedMotion: boolean): void {
  material.uniforms.flowTime.value = reducedMotion || !Number.isFinite(seconds) ? 0 : seconds;
}
