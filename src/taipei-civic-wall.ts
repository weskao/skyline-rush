import type { MeshStandardMaterial } from 'three';

/** Stone blocks on the existing 24 m by 12 m boxes. Integral courses line up
 * across streamed boundaries; only the material changes, not the tunnel aperture. */
export function addTaipeiCivicWall(material: MeshStandardMaterial): void {
  material.customProgramCacheKey = () => 'taipei-civic-wall-stone-v1';
  const varying = 'varying vec2 vTaipeiCivicWall;';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n'+varying)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTaipeiCivicWall = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n'+varying)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 masonry = vTaipeiCivicWall * vec2(12.,8.);
        vec2 footprint = fwidth(masonry);
        vec2 edgeAA = clamp(footprint,vec2(.003),vec2(.095));
        float course = floor(masonry.y);
        masonry.x += .5*mod(course,2.);
        vec2 distanceToJoint = abs(fract(masonry+.5)-.5);
        vec2 seam = 1.-smoothstep(vec2(.010,.013),vec2(.022,.031)+edgeAA,distanceToJoint);
        float stableDetail = 1.-smoothstep(.12,.32,max(footprint.x,footprint.y));
        float taipeiCivicMortar = max(seam.x,seam.y)*stableDetail;
        float quarryVariation = fract(.313*floor(masonry.x)+.439*course);
        float splash = 1.-smoothstep(.02,.23,vTaipeiCivicWall.y);
        diffuseColor.rgb *= (1.-.31*taipeiCivicMortar+.10*(quarryVariation-.5)*stableDetail)
          * mix(vec3(1.,.97,.92),vec3(.68,.72,.72),splash);
      `);
  };
}
