import * as THREE from 'three';
import { SKIN_MOTION } from './airflow-geometry.ts';

// The car-local airflow streamlines; aero-vfx.js fits wakeRange/rippleScale from airflowFrame() and drives the rest per frame.
export function createAirflowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...Object.fromEntries(['time', 'power', 'speed', 'density', 'length', 'suction', 'turbulence', 'downforce', 'nitroMix', 'edgeDetail'].map(key => [key, { value: 0 }])), wakeRange: { value: new THREE.Vector2() }, rippleScale: { value: new THREE.Vector2() }, skinTint: { value: new THREE.Vector3(1, 1, 1) }, skinPattern: { value: 0 }, trailAccent: { value: new THREE.Vector4(1, 1, 1, 0) } },
    vertexShader: `attribute float flowType; attribute float lane; attribute vec2 flowOutward; varying vec2 vUv; varying float vType; varying float vLane;
      uniform float time; uniform float turbulence; uniform float downforce;uniform float skinPattern; uniform vec2 wakeRange, rippleScale;
      void main(){vUv=uv;vType=flowType;vLane=lane;vec3 p=position;
        float wake=smoothstep(wakeRange.x,wakeRange.y,p.z);p.x+=sin(time*2.+p.z*3.+lane*9.)*wake*turbulence*.13*rippleScale.x;
        p.y+=wake*downforce*.25*rippleScale.y;
        float along=(position.z-wakeRange.x)/(wakeRange.y-wakeRange.x);
        float phase=along*(7.+skinPattern*3.)+time*(1.+skinPattern*.7)+lane*6.28;
        if(skinPattern>.5){
          float ripple=(.5+.5*sin(phase))*(${SKIN_MOTION.ripple[0]}+skinPattern*${SKIN_MOTION.ripple[1]})*(1.+wake);
          p.xy+=flowOutward*rippleScale*ripple;
          if(skinPattern>1.5&&flowType!=1.){
            vec2 tangent=vec2(flowOutward.y,-flowOutward.x);
            p.xy+=tangent*rippleScale*cos(phase)*(${SKIN_MOTION.sway[0]}+skinPattern*${SKIN_MOTION.sway[1]});
          }
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vUv; varying float vType; varying float vLane;
      uniform float time,power,speed,density,length,suction,downforce,nitroMix,skinPattern,edgeDetail;uniform vec3 skinTint;uniform vec4 trailAccent;
      void main(){if(vLane>density)discard;
        float t=fract(vUv.x*2.-time*speed+vLane*3.);
        float pulse=smoothstep(1.-length,1.-length+.10,t)*(1.-smoothstep(.84,1.,t));
        float point=pow(max(0.,1.-abs(t-.83)*14.),3.);
        float ends=smoothstep(0.,.09,vUv.x)*(1.-smoothstep(.85,1.,vUv.x));
        float strength=vType>.5&&vType<1.5?suction*(.55+downforce*.45):vType>1.5?.35+downforce*.55:1.;
        vec3 color=mix(vec3(.18,.65,1.),vec3(.7,.95,1.),pulse*.6+point*.4)*skinTint;
        color=mix(color,mix(vec3(1.,.82,.4),trailAccent.rgb,trailAccent.a),clamp(nitroMix,0.,1.)*.85); // NITRO gold = the --nitro CSS token; an equipped trail skin replaces it
        float pattern=1.;
        if(skinPattern>.5) pattern=.6+.4*sin(vUv.y*11.+time*(2.+skinPattern));
        if(skinPattern>1.5) pattern=(.60+.40*abs(sin(vUv.y*20.+time*4.+vLane*8.)))*mix(1.,.68,smoothstep(.20,.95,vLane));
        if(skinPattern>2.5){
          float phase=fract(vUv.y*9.+vLane*4.+time*.75);
          float segment=smoothstep(.08,.31,phase)*(1.-smoothstep(.66,.94,phase));
          pattern=.28+.55*segment;
        }
        if(edgeDetail>0.&&skinPattern>.5){
          float seam=.5+.5*cos(vUv.x*31.-time*3.+vLane*6.);
          pattern*=mix(1.,.78+.22*seam,edgeDetail);
        }
        gl_FragColor=vec4(color*(1.+point*.62),ends*power*(.08+pulse*.7+point*.2)*strength*pattern);}`,
  });
}

// The underbody low-pressure zone beneath the streamlines.
export function createPressureMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { power: { value: 0 }, time: { value: 0 }, skinTint: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float power,time;uniform vec3 skinTint;void main(){vec2 p=vUv*2.-1.;
      float edge=pow(max(0.,1.-dot(p,p)*.65),3.);float wave=.7+.3*sin(length(p)*25.+time*6.);
      gl_FragColor=vec4(vec3(.08,.55,.8)*skinTint,edge*wave*power*.15);}`,
  });
}
