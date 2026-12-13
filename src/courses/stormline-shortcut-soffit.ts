import type { MeshStandardMaterial } from 'three';

/** Reuse the opaque shortcut slab; top, side and bottom have independent finishes. */
export function addStormlineShortcutSoffit(material: MeshStandardMaterial, enabled: { value: number }, firstSpan: [number, number]): void {
  material.customProgramCacheKey = () => 'stormline-shortcut-soffit-v5';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormlineSoffit = enabled;
    shader.uniforms.atlasStormlineFirstSoffitSpan = { value: firstSpan };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStormlineSoffit; attribute float stormlineDeckAcross; varying float vStormlineDeckAcross;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStormlineSoffit = uv; vStormlineDeckAcross = stormlineDeckAcross;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStormlineSoffit; varying float vStormlineDeckAcross; uniform float atlasStormlineSoffit; uniform vec2 atlasStormlineFirstSoffitSpan;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        // The front floodway underside is dark concrete with broad transverse
        // crossmembers in the reference. Use the already-authored metric UVs;
        // the traversable top, physical headroom and second deck keep their geometry.
        bool stormlineFirstDeck = atlasStormlineSoffit > .5
          && vStormlineSoffit.x >= atlasStormlineFirstSoffitSpan.x
          && vStormlineSoffit.x <= atlasStormlineFirstSoffitSpan.y;
        bool stormlineFirstTop = stormlineFirstDeck
          && vStormlineSoffit.y > 3.5 && vStormlineSoffit.y < 4.5;
        float stormlineTopGuide = 0.;
        if (stormlineFirstTop) {
          float across = vStormlineDeckAcross;
          float margin = abs(abs(across-.5)-.447);
          float guideAA = clamp(fwidth(across),.003,.048);
          float guideFade=1.-smoothstep(.025,.095,fwidth(across));
          stormlineTopGuide=(1.-smoothstep(.013,.017+guideAA,margin))*guideFade;
          float jointPhase=vStormlineSoffit.x/11.5;
          float jointAA=clamp(fwidth(jointPhase),.003,.065);
          float joint=(1.-smoothstep(.025,.064+jointAA,abs(fract(jointPhase+.5)-.5)))
            *(1.-smoothstep(.14,.34,fwidth(jointPhase)));
          float damp=.54+.17*sin(across*14.+vStormlineSoffit.x*.037)
            +.19*sin(across*33.-vStormlineSoffit.x*.012);
          vec3 wetSteel=mix(vec3(.035,.043,.062),vec3(.082,.100,.126),damp);
          diffuseColor.rgb=mix(diffuseColor.rgb,wetSteel,.83)*(1.-.32*joint);
        }
        bool stormlineFirstUnderside = stormlineFirstDeck && abs(vStormlineSoffit.y) <= 1.;
        bool stormlineFirstFascia = stormlineFirstDeck
          && vStormlineSoffit.y >= 2. && vStormlineSoffit.y <= 3.;
        if (stormlineFirstFascia) {
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.058,.073,.090),.82);
        }
        float stormlineCrossmember = 0.;
        if (stormlineFirstUnderside) {
          float module = (vStormlineSoffit.x-atlasStormlineFirstSoffitSpan.x)/8.5;
          float edge = abs(fract(module + .5)-.5);
          float aa = clamp(fwidth(module),.003,.07);
          stormlineCrossmember = (1.-smoothstep(.071,.106+aa,edge))*(1.-smoothstep(.13,.29,fwidth(module)));
          float bevel = smoothstep(.088,.129+aa,edge)*(1.-smoothstep(.157,.205+aa,edge));
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.063,.070,.080),.78)
            *(1.-.53*stormlineCrossmember+.11*bevel);
        }
        if (atlasStormlineSoffit > .5 && vStormlineSoffit.y < 3.2) {
          float panel = vStormlineSoffit.x / 8.5;
          float jointDistance = abs(fract(panel + .5) - .5);
          float jointAA = clamp(fwidth(panel), .002, .07);
          float joint = 1. - smoothstep(.009, .009 + jointAA, jointDistance);
          diffuseColor.rgb *= 1.08 - .45 * joint;
        } else if (atlasStormlineSoffit > .5 && vStormlineSoffit.y > 4.5) {
          float height = vStormlineSoffit.y-5.;
          float stormlineEndFaceBand = smoothstep(.62,.74,height)*(1.-smoothstep(.86,.95,height));
          diffuseColor.rgb *= 1.07 + .48 * stormlineEndFaceBand;
        }
      `)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        if (stormlineFirstTop) {
          totalEmissiveRadiance *= .18;
          totalEmissiveRadiance += vec3(.022,.132,.169)*stormlineTopGuide;
        }
        if (stormlineFirstFascia) {
          totalEmissiveRadiance *= .14;
          // Side UVs run in opposite height directions. Keep a narrow guide on
          // both physical side faces, softened once narrower than a pixel.
          float guideDist = abs(vStormlineSoffit.y-2.5);
          float guideAA = clamp(fwidth(vStormlineSoffit.y),.01,.15);
          float stormlineFasciaGuide = 1.-smoothstep(.037,.046+guideAA,guideDist);
          totalEmissiveRadiance += vec3(.025,.135,.192)*stormlineFasciaGuide;
        }
        if (stormlineFirstUnderside) {
          // Desaturate the broad cyan deck glow without touching the warm fixtures below.
          float stormlineDeckLuminance = dot(totalEmissiveRadiance,vec3(.213,.715,.072));
          totalEmissiveRadiance = vec3(.64,.70,.81)*stormlineDeckLuminance*(.46-.30*stormlineCrossmember);
        }
        if (atlasStormlineSoffit > .5 && abs(vStormlineSoffit.y) <= 1.) {
          float fixture = abs(fract(vStormlineSoffit.x / 18. + .5) - .5);
          float rail = abs(abs(vStormlineSoffit.y) - .57);
          float stormlineSoffitGuide = (1. - smoothstep(.056,.074,fixture))
            * (1. - smoothstep(.054,.080,rail));
          totalEmissiveRadiance += vec3(.48,.30,.13) * stormlineSoffitGuide;
        } else if (atlasStormlineSoffit > .5 && vStormlineSoffit.y > 4.5) {
          totalEmissiveRadiance *= .43;
        }
      `);
  };
}
