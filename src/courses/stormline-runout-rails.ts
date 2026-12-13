import type { MeshBasicMaterial } from 'three';

/** Finish-area steel and inset marker plates, on the existing opaque runout rails. */
export function addStormlineRunoutRails(material: MeshBasicMaterial, length: number, enabled: { value: number }): void {
  material.customProgramCacheKey = () => 'stormline-terminal-rail-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormlineRunoutEnabled = enabled;
    shader.uniforms.atlasStormlineRunoutHalf = { value: length / 2 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 atlasStormlineRail;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\natlasStormlineRail = vec3(position.z, uv.y, abs(normal.x));');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 atlasStormlineRail; uniform float atlasStormlineRunoutEnabled, atlasStormlineRunoutHalf;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (atlasStormlineRunoutEnabled > .5) {
          // Local +Z faces the finish; the rail continues along local -Z.
          float station = atlasStormlineRunoutHalf - atlasStormlineRail.x;
          float footprint = fwidth(station);
          float alongAA = clamp(footprint,.01,.65);
          float acrossAA = clamp(fwidth(atlasStormlineRail.y),.01,.15);
          float along = abs(mod(station,16.)-8.);
          float height = abs(atlasStormlineRail.y-.62);
          float side = step(.5,atlasStormlineRail.z);
          float fade = 1.-smoothstep(.81,2.35,footprint);
          float atlasStormlineTerminalInset = (1.-smoothstep(1.18,1.26+alongAA,along))
            * (1.-smoothstep(.24,.27+acrossAA,height)) * side * fade;
          float marker = (1.-smoothstep(.79,.88+alongAA,along))
            * (1.-smoothstep(.12,.16+acrossAA,height)) * side * fade;
          vec3 steel = mix(vec3(.080,.096,.107),vec3(.033,.045,.056),side);
          steel = mix(steel,vec3(.015,.022,.030),atlasStormlineTerminalInset*.90);
          diffuseColor.rgb = mix(steel,vec3(.95,.43,.071),marker);
        }
      `);
  };
}
