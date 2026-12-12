import type { MeshStandardMaterial } from 'three';

/** A readable road edge and bitumen finish in the existing opaque deck pass. */
export function applySkyfallRoadFinish(material: MeshStandardMaterial, isFlightDeck: boolean) {
  material.customProgramCacheKey = () => 'skyfall-road-finish-v3';
  material.onBeforeCompile = shader => {
    shader.uniforms.skyfallFlightDeck = { value: isFlightDeck ? 1 : 0 };
    shader.vertexShader = 'varying vec2 skyfallRoadUv;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nskyfallRoadUv = uv;');
    shader.fragmentShader = 'varying vec2 skyfallRoadUv;\nuniform float skyfallFlightDeck;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float shoulder = abs(skyfallRoadUv.x - .5) * 2.0;
        float edgeAA = clamp(fwidth(skyfallRoadUv.x) * 2.0, .001, .065);
        float lane = 1.0 - smoothstep(.007, .007 + edgeAA, abs(shoulder - .892));
        float sideStrip = smoothstep(.951 - edgeAA, .951 + edgeAA, shoulder);
        float wetStripe = smoothstep(.21, .84, shoulder) * (1.0 - sideStrip);
        float along = skyfallRoadUv.y;
        float nearDetail = 1.0 - smoothstep(.072, .23, fwidth(along));
        vec2 gritUv = vec2(skyfallRoadUv.x * 720.0, along * 310.0);
        float gritSize = max(fwidth(gritUv.x), fwidth(gritUv.y));
        vec2 gritCell = floor(gritUv);
        float grit = fract(52.9829189 * fract(dot(gritCell, vec2(.06711056, .00583715)))) - .5;
        float aggregate = grit * (1.0 - smoothstep(.42, 1.22, gritSize));
        float joints = abs(fract(along * .56 + .5) - .5);
        float panelBreak = (1.0 - smoothstep(.009, .038, joints)) * nearDetail;
        vec3 pavement = diffuseColor.rgb * mix(.36, .64, skyfallFlightDeck)
          * (1.0 + aggregate * .090 - panelBreak * mix(.056, .26, skyfallFlightDeck));
        pavement = mix(pavement, diffuseColor.rgb * .73, sideStrip * .64);
        vec3 edgePaint = mix(vec3(.48, .46, .37), vec3(.21, .62, .69), skyfallFlightDeck);
        diffuseColor.rgb = mix(pavement, edgePaint, lane * .83);
        // UV.y is 0.1 per track metre; the 12 m cadence spans streamed chunks.
        float centrePhase = abs(fract(along / 1.2 + .5) - .5);
        float dashAA = clamp(fwidth(along / 1.2), .001, .14);
        float dash = 1.0 - smoothstep(.145, .145 + dashAA, centrePhase);
        float centreAA = clamp(fwidth(skyfallRoadUv.x), .0007, .026);
        float centreLine = 1.0 - smoothstep(.0034, .0034 + centreAA, abs(skyfallRoadUv.x - .5));
        float centrePaint = (1.0 - skyfallFlightDeck) * centreLine * dash * nearDetail * .85;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.59, .61, .60), centrePaint);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .43, wetStripe * .86);
        roughnessFactor = mix(roughnessFactor, .68, max(lane, centrePaint));
      `)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Skylight reflected off patchy wet shoulders. Longitudinal UVs are
        // continuous across chunks, and every undersampled narrow band fades.
        vec3 skyfallWetView = normalize(vViewPosition);
        float skyReflectedGrazing = pow(clamp(1.0 - abs(dot(normal, skyfallWetView)), 0.0, 1.0), 3.0);
        float skyfallWetShoulder = smoothstep(.33, .9, shoulder) * (1.0 - sideStrip)
          * (1.0 - max(lane, centrePaint));
        float skyfallWetStreak = .5 + .5 * sin(skyfallRoadUv.x * 88.0 + 1.06 * sin(along * .42));
        float skyfallWetAA = 1.0 - smoothstep(.30, 1.20, fwidth(skyfallRoadUv.x) * 88.0);
        float skyfallWetPatch = .48 + .28 * sin(along * .86 + shoulder * 5.1)
          + .17 * sin(along * 1.77 - shoulder * 7.5);
        float skyfallWetPattern = .12 + smoothstep(.27, .76, skyfallWetPatch)
          * mix(.21, smoothstep(.35, .95, skyfallWetStreak), skyfallWetAA);
        float skyfallSkySheen = skyfallWetShoulder * (1.0 - skyfallFlightDeck)
          * skyReflectedGrazing * skyfallWetPattern * .26;
        reflectedLight.indirectSpecular += vec3(.49,.69,.86) * skyfallSkySheen;
      `);
  };
}
