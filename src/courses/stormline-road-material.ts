import { Vector2, type MeshStandardMaterial } from 'three';

type StreetDrain = { width:number; enabled:{value:number}; lamps?:readonly (readonly [number,number])[] };
type CurveHatching = { width: number; enabled: { value: number }; span: [number, number]; floodExitGrates?: [number, number] };

// Damp asphalt returns streaks from lit rails and façades at shallow view angles.
// Keep the approximation on the existing opaque road, not a mirror/coplanar overlay.
export function addWetReflections(material: MeshStandardMaterial, stormFlash: { value: number } | undefined,
  streetDrain?: StreetDrain, curve?: CurveHatching, headroomEnabled = { value: 1 }): void {
  const exitGrates = curve?.floodExitGrates;
  const lamps = (streetDrain?.lamps??[]).map(([s,lane])=>new Vector2(s,lane));
  const needStation = Boolean(curve||lamps.length);
  material.customProgramCacheKey = () => 'stormline-wet-rail-sheen-v6'
    + (stormFlash ? '-flash' : '') + (streetDrain ? '-drains' : '') + (curve ? '-curve' : '') + (exitGrates ? '-flood-exit-grates' : '')
    + (lamps.length ? `-wet-lamps-${lamps.length}` : '');
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormIblEnabled = headroomEnabled;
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
    if (exitGrates) shader.uniforms.atlasFloodExitGrateSpan = { value: exitGrates };
    if (lamps.length) shader.uniforms.atlasStreetWarmLamps = { value:lamps };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 atlasWetReflectedV;'
        + (needStation ? '\nattribute float atlasStormCurveStation; varying float vStormCurveStation;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\natlasWetReflectedV = uv;'
        + (needStation ? '\nvStormCurveStation = atlasStormCurveStation;' : ''));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 atlasWetReflectedV;\nuniform float atlasStormIblEnabled;'
        + (stormFlash ? '\nuniform float atlasStormFlash;' : '')
        + (streetDrain ? '\nuniform float atlasStreetDrainEnabled, atlasStreetDrainRoadWidth;' : '')
        + (needStation ? '\nvarying float vStormCurveStation;' : '')
        + (curve ? '\nuniform float atlasStormCurveEnabled, atlasStormCurveWidth; uniform vec2 atlasStormCurveSpan;' : '')
        + (lamps.length ? `\nuniform vec2 atlasStreetWarmLamps[${lamps.length}];` : '')
        + (exitGrates ? '\nuniform vec2 atlasFloodExitGrateSpan;' : ''))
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
      ` : '') + (exitGrates ? `
        float atlasFloodExitGrate = 0.;
        if (atlasStormCurveEnabled > .5) {
          float edgeMetres = min(atlasWetReflectedV.x, 1.-atlasWetReflectedV.x) * atlasStormCurveWidth;
          float station = vStormCurveStation;
          float gutterAA = clamp(fwidth(edgeMetres), .012, .32);
          float stationFootprint = fwidth(station);
          float alongAA = clamp(stationFootprint, .012, .48);
          float local = abs(mod(station + 36., 72.) - 36.);
          float outer = smoothstep(.10,.17+gutterAA,edgeMetres)*(1.-smoothstep(1.38,1.47+gutterAA,edgeMetres));
          float frame = (1.-smoothstep(2.63,2.71+alongAA,local)) * outer;
          float inset = smoothstep(.27,.33+gutterAA,edgeMetres)*(1.-smoothstep(1.17,1.24+gutterAA,edgeMetres));
          float inside = (1.-smoothstep(2.42,2.49+alongAA,local))*inset;
          float rib = 1.-smoothstep(.04,.084+alongAA,abs(mod(station+.18,.36)-.18));
          rib = mix(.37,rib,1.-smoothstep(.09,.32,alongAA));
          float span = step(atlasFloodExitGrateSpan.x,station)*(1.-step(atlasFloodExitGrateSpan.y,station));
          atlasFloodExitGrate = frame * span * (1.-smoothstep(.50,1.35,stationFootprint));
          vec3 grate = mix(vec3(.091,.117,.128),mix(vec3(.013,.018,.024),vec3(.081,.105,.123),rib),inside);
          diffuseColor.rgb = mix(diffuseColor.rgb,grate,atlasFloodExitGrate*.94);
        }
      ` : ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Retain muted sky reflections, but don't let the strongest highlights
        // wash out the blue and amber edge cues or the painted road.
        float stormIblPeak = max(reflectedLight.indirectSpecular.r,
          max(reflectedLight.indirectSpecular.g, reflectedLight.indirectSpecular.b));
        const float knee = .028;
        const float shoulder = .063;
        float peakOverKnee = max(0.0, stormIblPeak - knee);
        float softPeak = min(stormIblPeak, knee + shoulder * peakOverKnee / (shoulder + peakOverKnee));
        reflectedLight.indirectSpecular *= mix(1.0, softPeak / max(stormIblPeak, .0001), atlasStormIblEnabled);
      `)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float atlasEdge = smoothstep(0.32, 0.5, abs(atlasWetReflectedV.x - 0.5));
        float atlasGrazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float atlasStreak = 0.48 + 0.34 * sin(atlasWetReflectedV.y * 0.23)
          + 0.18 * cos(atlasWetReflectedV.y * 0.65 + atlasWetReflectedV.x * 5.0);
        vec3 atlasRailAmber = vec3(0.245, 0.112, 0.028);
        vec3 atlasRailCyan = vec3(0.026, 0.18, 0.23);
        vec3 atlasLamp = mix(atlasRailAmber, atlasRailCyan, atlasWetReflectedV.x);
        totalEmissiveRadiance += atlasLamp * atlasEdge * atlasGrazing * atlasGrazing * atlasStreak${streetDrain ? ' * (1. - .79 * atlasStreetDrain)' : ''}${curve ? ' * (1. - .40 * atlasStormCurvePaint)' : ''}${exitGrates ? ' * (1. - .72 * atlasFloodExitGrate)' : ''};
        ${streetDrain ? `
        if (atlasStreetDrainEnabled > .5) {
          float stormlineFilmAcross = smoothstep(.12,.23,abs(atlasWetReflectedV.x-.5)) * (1. - smoothstep(.30,.39,abs(atlasWetReflectedV.x-.5)));
          float stormlineFilmPulse = smoothstep(.37,.86,atlasStreak) * (1. - smoothstep(2.,10.,fwidth(atlasWetReflectedV.y)));
          vec3 stormlineFilmInk = mix(vec3(.143,.069,.026),vec3(.025,.094,.133),smoothstep(.33,.67,atlasWetReflectedV.x));
          totalEmissiveRadiance += stormlineFilmInk * stormlineFilmAcross * stormlineFilmPulse
            * atlasGrazing * atlasGrazing * (1. - .85 * atlasStreetDrain);
        }` : ''}
        ${lamps.length ? `
        if (atlasStreetDrainEnabled > .5) {
          float atlasStreetLampReflection = 0.;
          for (int pod = 0; pod < ${lamps.length}; pod++) {
            vec2 site = atlasStreetWarmLamps[pod];
            float along = vStormCurveStation - site.x;
            float across = (atlasWetReflectedV.x - site.y) * atlasStreetDrainRoadWidth;
            float tail = 1. - smoothstep(11.,26.,abs(along));
            float strip = 1. - smoothstep(.42,1.50+.013*abs(along),abs(across));
            float ripples = .68 + .20*sin(along*.58) + .12*cos(along*1.34 + across*3.7);
            atlasStreetLampReflection += tail * strip * ripples;
          }
          totalEmissiveRadiance += vec3(.205,.094,.021) * atlasStreetLampReflection
            * atlasGrazing*atlasGrazing * (1. - .79*atlasStreetDrain);
        }` : ''}
        ${stormFlash ? 'totalEmissiveRadiance += vec3(0.024, 0.036, 0.065) * atlasStormFlash * atlasGrazing * atlasGrazing;' : ''}
      `);
  };
}

