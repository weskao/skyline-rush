import { AURORA_CURTAIN_GLSL } from './aurora-sky-curtains.ts';
import { COASTAL_LOW_CLOUD_GLSL } from './coastal-marine-clouds.ts';
import { COSMIC_PLANET_GLSL } from './courses/cosmic-sky.ts';
import { DUNE_DUST_WALL_GLSL, DUNE_REDUCED_RING_DUST_GLSL } from './courses/dune-atmosphere.ts';

/** Fragment source for the shared sky dome; the backdrop owns all live uniforms. */
export const CLASSIC_SKY_FRAGMENT = `varying vec3 vPosition; uniform vec3 top; uniform vec3 horizon,cloudTint; uniform float warmth,aurora,time,cloudOpacity,cloudSun,taipeiDusk,cloudStructure,skyfallBridgeBlue,duneClear,duneDust,duneRingDust,auroraCurtains,coastalBayLight,coastalMarineCloud,cosmicFlightDust;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      ${COSMIC_PLANET_GLSL}
      ${DUNE_DUST_WALL_GLSL}
      ${DUNE_REDUCED_RING_DUST_GLSL}
      ${AURORA_CURTAIN_GLSL}
      void main(){vec3 dir=normalize(vPosition);float h=dir.y;
        vec3 skyHorizon=horizon, skyTop=top, clouds=cloudTint;
        float warm=warmth;
        if(taipeiDusk>.001){
          skyHorizon=mix(skyHorizon,vec3(.55,.235,.19),taipeiDusk);
          skyTop=mix(skyTop,vec3(.083,.095,.18),taipeiDusk);
          clouds=mix(clouds,vec3(.31,.17,.25),taipeiDusk);
          warm=mix(warm,.53,taipeiDusk);
        }
        if (coastalBayLight > 0.) {
          skyTop=mix(skyTop,vec3(.148,.251,.336),coastalBayLight);
          skyHorizon=mix(skyHorizon,vec3(.69,.535,.359),coastalBayLight);
          clouds=mix(clouds,vec3(.61,.48,.365),coastalBayLight);
          warm=mix(warm,.27,coastalBayLight);
        }
        bool auroraNight=auroraCurtains>0. && aurora>0.;
        bool alpineDaylight=cloudStructure>6.5;
        bool monsoonOvercast=cloudStructure>5.5&&!alpineDaylight;
        bool stormOvercast=cloudStructure>4.5&&cloudStructure<5.5;
        bool cosmicPlanet=cloudStructure>3.5&&cloudStructure<4.5;
        bool polarDaylight=cloudStructure>2.5&&cloudStructure<3.5;
        bool canyonDaylight=cloudStructure>1.5&&cloudStructure<2.5;
        bool skyfallCloud=cloudStructure>.5&&cloudStructure<1.5;
        if (alpineDaylight) {
          skyTop=vec3(.102,.235,.465);
          skyHorizon=vec3(.375,.526,.661);
          warm=0.;
        } else if (monsoonOvercast) {
          skyTop=vec3(.137,.167,.163);
          skyHorizon=vec3(.393,.447,.419);
          warm=0.0;
        } else if (stormOvercast) {
          skyTop=vec3(.031,.045,.067);
          skyHorizon=vec3(.093,.124,.160);
          warm=0.0;
        } else if (polarDaylight) {
          skyTop=vec3(.215,.385,.60);
          skyHorizon=vec3(.59,.69,.77);
          warm=0.0;
        } else if (canyonDaylight) {
          skyTop=vec3(.155,.328,.61);
          skyHorizon=vec3(.40,.53,.72);
          warm=.025;
        } else if (skyfallCloud) {
          skyTop=mix(skyTop,vec3(.11,.28,.52),.72);
          // More saturated only above the cable-deck skyline; keep the horizon and later pale falls.
          skyTop=mix(skyTop,vec3(.035,.13,.40),skyfallBridgeBlue*.76);
          skyHorizon=mix(skyHorizon,vec3(.63,.73,.78),.56);
        }
        if (duneClear > .001) {
          skyTop=mix(skyTop,vec3(.14,.32,.61),duneClear);
          skyHorizon=mix(skyHorizon,vec3(.46,.54,.64),duneClear*.91);
          clouds=mix(clouds,vec3(.65,.67,.68),duneClear);
          warm=mix(warm,.075,duneClear);
        }
        if (auroraNight) {
          skyHorizon=mix(skyHorizon,vec3(.052,.095,.155),.73);
        }
        vec3 col=mix(skyHorizon,skyTop,smoothstep(-.03,.65,h));
        // Keep the old fog-compatible color below the crest; blue emerges above the horizon.
        if (alpineDaylight) col=mix(horizon,col,smoothstep(-.095,.068,h));
        float light=pow(max(0.,dot(dir,normalize(vec3(-.22,.055,-1.)))),12.);
        col+=vec3(.65,.21,.07)*light*warm;
        vec2 p=dir.xz/(max(.08,abs(h)))*2.;
        if (auroraNight) p*=vec2(.25,.48);
        else if (alpineDaylight) p=p*vec2(.26,.49)+vec2(.005,-.002)*time;
        else if (monsoonOvercast) p*=vec2(.36,.61);
        else if (stormOvercast) p*=vec2(.32,.67);
        else if (polarDaylight) p*=vec2(.27,.42);
        else if (canyonDaylight) p*=vec2(.38,.63);
        else if (skyfallCloud) p*=vec2(.23,.39);
        else if (coastalMarineCloud > 0.) p = dir.xz / max(.035, h + .05)*vec2(1.10,1.58) + vec2(.006,-.003)*time;
        float cloud=noise(p*1.8)*.6+noise(p*4.5)*.25+noise(p*9.)*.15;
        float band=smoothstep(.05,.13,h)*(1.-smoothstep(.3,.62,h));
        if (auroraNight) {
          // Leave the polar curtains clear: cool high wisps and a shallow violet horizon, not sunlit gold flecks.
          float wisps=smoothstep(.49,.76,cloud)*smoothstep(.08,.23,h)*(1.-smoothstep(.48,.72,h));
          float horizonHaze=smoothstep(.31,.66,cloud)*smoothstep(-.049,.012,h)*(1.-smoothstep(.025,.124,h));
          col=mix(col,vec3(.046,.064,.108),wisps*.30*cloudOpacity);
          col=mix(col,vec3(.21,.107,.174),horizonHaze*.34*cloudOpacity);
        } else if (monsoonOvercast) {
          // Filtered wet-season daylight: one low grey layer and a brighter humid horizon.
          float humidity=(1.-smoothstep(.025,.31,max(0.,h)));
          float strands=smoothstep(.32,.70,cloud+.13*humidity);
          vec3 monsoonCloudDeck=mix(vec3(.174,.201,.196),vec3(.418,.461,.436),strands);
          col=mix(col,monsoonCloudDeck,.80*cloudOpacity);
          col=mix(col,vec3(.416,.460,.426),.39*humidity);
        } else if (stormOvercast) {
          float stormCloudLedge=smoothstep(.26,.66,cloud)*smoothstep(-.025,.11,h);
          float leading=smoothstep(.44,.71,cloud - .085*h);
          vec3 stormLayer=mix(vec3(.034,.051,.076),vec3(.135,.156,.184),leading);
          col=mix(col,stormLayer,stormCloudLedge*.83*cloudOpacity);
        } else if (polarDaylight) {
          float overcast=smoothstep(.36,.68,cloud)*(1.-smoothstep(.66,.91,h));
          vec3 iceCloud=mix(vec3(.405,.55,.69),vec3(.83,.86,.88),smoothstep(.38,.70,cloud));
          col=mix(col,iceCloud,overcast*.76*cloudOpacity);
        } else if (canyonDaylight) {
          float wisps=smoothstep(.57,.72,cloud)*smoothstep(.018,.15,h)*(1.-smoothstep(.47,.78,h));
          col=mix(col,vec3(.79,.81,.84),wisps*.42*cloudOpacity);
        } else if (skyfallCloud) {
          float cumulus=smoothstep(.42,.66,cloud)*smoothstep(.005,.10,h)*(1.-smoothstep(.48,.86,h));
          vec3 litCloud=mix(vec3(.39,.51,.60),vec3(.92,.90,.84),smoothstep(.44,.75,cloud+light*.14));
          col=mix(col,litCloud,cumulus*.88*cloudOpacity);
        } else if (alpineDaylight) {
          float wisps=smoothstep(.49,.71,cloud)*smoothstep(.044,.20,h)*(1.-smoothstep(.41,.71,h));
          col=mix(col,vec3(.81,.84,.86),wisps*.80*cloudOpacity);
        } else if (coastalMarineCloud > 0.) {
          ${COASTAL_LOW_CLOUD_GLSL}
        } else {
          col=mix(col,clouds+vec3(.32,.12,.02)*light*cloudSun*(1.-.82*duneClear),smoothstep(.45,.75,cloud)*band*.6*cloudOpacity);
        }
        if (duneDust > .001) col = duneDustWall(dir,col,duneDust,time);
        if (duneRingDust > .001) col = duneReducedRingDustSky(dir,col,duneRingDust);
        if (cosmicPlanet && cosmicFlightDust > .001) col = cosmicDustSky(dir,col,cosmicFlightDust,time,cloud);
        if (cosmicPlanet) col = cosmicPlanetSky(dir,col);
        if (!polarDaylight && aurora > 0.0) {
          if (auroraCurtains>.0)col+=atlasAuroraCurtain(dir,time,auroraCurtains)*aurora;
          else {
            float ribbon=pow(max(0.,sin(dir.x*9.+sin(dir.z*6.+time*.08)*2.+h*16.)),12.);
            col+=vec3(.04,.8,.35)*ribbon*band*aurora;
          }
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
