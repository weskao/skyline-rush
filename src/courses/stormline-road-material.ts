import type { MeshStandardMaterial } from 'three';

type CurveHatching = { width: number; enabled: { value: number }; span: [number, number] };

// Damp asphalt returns streaks from lit rails and façades at shallow view angles.
// Keep the approximation on the existing opaque road, not a mirror/coplanar overlay.
export function addWetReflections(material: MeshStandardMaterial, stormFlash: { value: number } | undefined,
  streetDrain?: { width: number; enabled: { value: number } }, curve?: CurveHatching): void {
  material.customProgramCacheKey = () => 'stormline-wet-rail-sheen-v3'
    + (stormFlash ? '-flash' : '') + (streetDrain ? '-drains' : '') + (curve ? '-curve' : '');
  material.onBeforeCompile = shader => {
    if (stormFlash) shader.uniforms.atlasStormFlash = stormFlash;
    if (streetDrain) {
      shader.uniforms.atlasStreetDrainEnabled = streetDrain.enabled;
      shader.uniforms.atlasStreetDrainRoadWidth = { value: streetDrain.width };
    }
    if (curve) {
      shader.uniforms.atlasStormCurveEnabled = curve.enabled;
      shader.uniforms.atlasStormCurveWidth = { value: curve.width };
      shader.uniforms.atlasStormCurveSpan = { value: curve.span };
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 atlasWetReflectedV;'
        + (curve ? '\nattribute float atlasStormCurveStation; varying float vStormCurveStation;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\natlasWetReflectedV = uv;'
        + (curve ? '\nvStormCurveStation = atlasStormCurveStation;' : ''));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 atlasWetReflectedV;'
        + (stormFlash ? '\nuniform float atlasStormFlash;' : '')
        + (streetDrain ? '\nuniform float atlasStreetDrainEnabled, atlasStreetDrainRoadWidth;' : '')
        + (curve ? '\nvarying float vStormCurveStation; uniform float atlasStormCurveEnabled, atlasStormCurveWidth; uniform vec2 atlasStormCurveSpan;' : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>' + (streetDrain ? `
        float atlasStreetDrain = 0.;
        if (atlasStreetDrainEnabled > .5) {
          float across = min(atlasWetReflectedV.x, 1.-atlasWetReflectedV.x) * atlasStreetDrainRoadWidth;
          float along = atlasWetReflectedV.y;
          float widthAA = clamp(fwidth(across), .008, .36);
          float alongAA = clamp(fwidth(along), .008, .43);
          float chamber = abs(fract((along+2.)/24.)-.5)*24.;
          float rail = smoothstep(.06, .10+widthAA, across)*(1.-smoothstep(.64,.73+widthAA,across));
          float panel = 1.-smoothstep(2.15,2.26+alongAA,chamber);
          float barDist = abs(fract(along/.28+.5)-.5)*.28;
          float slots = smoothstep(.036,.065+alongAA,barDist)*(1.-smoothstep(.085,.30,alongAA));
          float inside = smoothstep(.15,.19+widthAA,across)*(1.-smoothstep(.53,.58+widthAA,across));
          atlasStreetDrain = panel * rail;
          diffuseColor.rgb = mix(diffuseColor.rgb,mix(vec3(.084,.108,.125),vec3(.013,.020,.026),
            inside * slots),atlasStreetDrain*.88);
        }
      ` : '') + (curve ? `
        float atlasStormCurvePaint = 0.;
        if (atlasStormCurveEnabled > .5) {
          float across = min(atlasWetReflectedV.x, 1.-atlasWetReflectedV.x) * atlasStormCurveWidth;
          float atlasStormCurvePhase = (vStormCurveStation + 1.65 * across) / 7.5;
          float phaseAA = clamp(fwidth(atlasStormCurvePhase), .01, .30);
          float edgeAA = clamp(fwidth(across), .012, .28);
          float atlasStormCurveStripe = (1.-smoothstep(.21,.21+phaseAA,abs(fract(atlasStormCurvePhase)-.5)))
            * (1.-smoothstep(.14,.30,phaseAA));
          float shoulder = smoothstep(.25,.36+edgeAA,across)*(1.-smoothstep(1.36,1.49+edgeAA,across));
          float span = smoothstep(atlasStormCurveSpan.x,atlasStormCurveSpan.x+32.,vStormCurveStation)
            * (1.-smoothstep(atlasStormCurveSpan.y-32.,atlasStormCurveSpan.y,vStormCurveStation));
          atlasStormCurvePaint = shoulder * span * atlasStormCurveStripe;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.49,.283,.054),atlasStormCurvePaint*.86);
        }
      ` : ''))
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float atlasEdge = smoothstep(0.32, 0.5, abs(atlasWetReflectedV.x - 0.5));
        float atlasGrazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float atlasStreak = 0.48 + 0.34 * sin(atlasWetReflectedV.y * 0.23)
          + 0.18 * cos(atlasWetReflectedV.y * 0.65 + atlasWetReflectedV.x * 5.0);
        vec3 atlasRailAmber = vec3(0.245, 0.112, 0.028);
        vec3 atlasRailCyan = vec3(0.026, 0.18, 0.23);
        vec3 atlasLamp = mix(atlasRailAmber, atlasRailCyan, atlasWetReflectedV.x);
        totalEmissiveRadiance += atlasLamp * atlasEdge * atlasGrazing * atlasGrazing * atlasStreak${streetDrain ? ' * (1. - .79 * atlasStreetDrain)' : ''}${curve ? ' * (1. - .40 * atlasStormCurvePaint)' : ''};
        ${stormFlash ? 'totalEmissiveRadiance += vec3(0.024, 0.036, 0.065) * atlasStormFlash * atlasGrazing * atlasGrazing;' : ''}
      `);
  };
}

