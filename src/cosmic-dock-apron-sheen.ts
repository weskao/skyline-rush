import { COSMIC_DOCK_STATIONS, COSMIC_DOCK_LAMPS } from './cosmic-docking-layout.ts';

/** The warm docking deck pools and the pre-entry streak share one absolute road shader. */
export const COSMIC_DOCK_APRON_SHEEN = `
    float firstBay=orbitalDockStation-${COSMIC_DOCK_STATIONS[0].toFixed(1)};
    float rearBay=orbitalDockStation-${COSMIC_DOCK_STATIONS[1].toFixed(1)};
    float bayMetres=abs(firstBay)<abs(rearBay)?firstBay:rearBay;
    float deckFade=1.-smoothstep(22.,44.,abs(bayMetres));
    if (deckFade > 0.) {
      // Long, split glints under the existing warm lamps. This is a baked
      // material cue, not a reflection render or a new moving light.
      vec4 lampOffset=abs(vec4(bayMetres+3.4)-vec4(${COSMIC_DOCK_LAMPS.map(x=>x.toFixed(1)).join(',')}));
      vec4 streak=1.-smoothstep(vec4(1.1),vec4(8.8),lampOffset);
      float lamps=max(max(streak.x,streak.y),max(streak.z,streak.w));
      float lanes=1.-smoothstep(.046,.13,abs(abs(vAtlasRoadUV.x-.5)-.129));
      orbitalDockGlint=deckFade*lamps*lanes*(1.-.5*orbitalPlateJoint);
      diffuseColor.rgb += vec3(.094,.047,.018)*orbitalDockGlint;
      orbitalPlateGloss += .10*orbitalDockGlint;
    }
    float cosmicDockApron=smoothstep(9460.,9515.,orbitalStation)
      *(1.-smoothstep(9568.,9606.,orbitalStation));
    if(cosmicDockApron>0.){
      float dockApronRight=1.-smoothstep(.035,.11,abs(vAtlasRoadUV.x-.815));
      float dockApronLeft=1.-smoothstep(.024,.085,abs(vAtlasRoadUV.x-.204));
      float rail=max(dockApronRight,.37*dockApronLeft);
      float sheen=rail*(.72+.28*lamp)*(1.-.68*orbitalPlateJoint);
      orbitalDockGlint+=.55*cosmicDockApron*sheen;
      diffuseColor.rgb+=vec3(.13,.076,.036)*cosmicDockApron*sheen;
      orbitalPlateGloss+=.11*cosmicDockApron*sheen;
    }
    // Soft violet glints from the existing 12 m outboard rail pockets,
    // limited to the post-finish apron outside both driving lanes.
    if (orbitalStation > 10065. && orbitalStation < 10350.) {
      float runoutPhase = smoothstep(10065.,10135.,orbitalStation)
        *(1.-smoothstep(10295.,10350.,orbitalStation));
      float runoutEdge = 1.-smoothstep(.014,.035,abs(abs(vAtlasRoadUV.x-.5)-.455));
      float runoutSheen = runoutPhase*runoutEdge*(.21+.79*lamp)*(1.-.65*orbitalPlateJoint);
      diffuseColor.rgb += vec3(.076,.033,.118)*runoutSheen;
      orbitalPlateGloss += .06*runoutSheen;
    }
`;
