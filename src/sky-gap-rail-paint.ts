import { Vector2, type MeshStandardMaterial } from 'three';

/** Paint only the lower sides of the existing instanced rail faces. */
export function installSkyGapRailPaint(rail: MeshStandardMaterial, rowRanges: readonly (readonly number[])[], mattePositions: readonly (readonly [number, 0 | 1])[] = []) {
  const stream = { value: new Vector2(0, 0) };
  const marked = rowRanges.map(([start,end])=>`(skyRailRow >= ${start}.0 && skyRailRow < ${end}.0)`).join(' || ');
  const matteMatch = mattePositions.map(([row, side]) =>
    `(skyRailRow == ${row}.0 && gl_InstanceID % 2 == ${side})`).join(' || ');
  const matteSlot = matteMatch ? `
        // Match only the repurposed parked slots; normal rails keep their finish.
        if (${matteMatch}) vSkyRailPaint.w = -1.0;` : '';
  rail.customProgramCacheKey = () => matteSlot ? `sky-gap-rail-paint-v1-matte-${mattePositions}` : 'sky-gap-rail-paint-v1';
  rail.onBeforeCompile = shader => {
    shader.uniforms.skyGapRailStream = stream;
    shader.vertexShader = `uniform vec2 skyGapRailStream; varying vec4 vSkyRailPaint;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vSkyRailPaint = vec4(0.0);
      #ifdef USE_INSTANCING
      if(skyGapRailStream.y > .5){
        float skyRailRow = skyGapRailStream.x + float(gl_InstanceID / 2);
        if(${marked}) {
          float railAlong = skyRailRow * 10.0 + (.5 - position.z) * length(instanceMatrix[2].xyz);
          vSkyRailPaint = vec4(railAlong, position.y, abs(normal.x), 1.0);
        }${matteSlot}
      }
      #endif`);
    shader.fragmentShader = `varying vec4 vSkyRailPaint;\n${shader.fragmentShader}`.replace('#include <color_fragment>', `
      #include <color_fragment>
      if(vSkyRailPaint.w > .5 && vSkyRailPaint.z > .75){
        float along = (vSkyRailPaint.x + .80 * vSkyRailPaint.y) / 2.3;
        float aa = min(.24, max(.035, fwidth(along)));
        float phase = fract(along);
        float amber = smoothstep(0., aa, phase) * (1. - smoothstep(.55 - aa, .55 + aa, phase));
        float band = smoothstep(-.48, -.38, vSkyRailPaint.y) * (1. - smoothstep(.02, .12, vSkyRailPaint.y));
        vec3 paint = mix(vec3(.025,.031,.041), vec3(.73,.44,.040), amber);
        diffuseColor.rgb = mix(diffuseColor.rgb, paint, band*.94);
      }`);
    if(matteSlot){
      // The broad fascia is slate, not polished guardrail steel. Suppress
      // its close specular flare without altering the ordinary rail finish.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n          if (vSkyRailPaint.w < -.5) diffuseColor.rgb *= vec3(.50,.61,.73);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n          if (vSkyRailPaint.w < -.5) roughnessFactor = .92;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n          if (vSkyRailPaint.w < -.5) metalnessFactor = .04;');
    }
  };
  return (startRow:number, enabled:boolean) => stream.value.set(startRow, Number(enabled));
}
