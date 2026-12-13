import { MathUtils } from 'three';

export function cosmicRunoutHorizonY(id:string,endless:boolean,distance:number){
  // The original fixed foreground is -6 m. The existing orbital deck
  // descends 29 m below the finish over its 1.5 km drawn continuation.
  if(id!=='cosmic'||endless||!Number.isFinite(distance))return -6;
  return -6-30*MathUtils.smoothstep(distance,9750,10000);
}

/** Keep the fallback behind the descending authored shell, not over its entrance. */
export function cosmicHyperdriveFloorDrop(id:string,preset:string,endless:boolean,quality:string,distance:number){
  if(id!=='cosmic'||preset!=='track'||endless||(quality!=='medium'&&quality!=='high')||!Number.isFinite(distance))return 0;
  return 12*MathUtils.smoothstep(distance,4610,4775)*(1-MathUtils.smoothstep(distance,5200,5375));
}

export function cosmicFlightDustMix(id:string,preset:string,endless:boolean,quality:string,distance:number){
  if(id!=='cosmic'||preset!=='track'||endless||quality==='low'||!Number.isFinite(distance))return 0;
  return MathUtils.smoothstep(distance,3410,3570)*(1-MathUtils.smoothstep(distance,4830,5000));
}

// The backdrop direction is world-fixed: turning the car crosses behind the
// horizon instead of dragging the planet along the chase camera.
export const COSMIC_PLANET_GLSL = /* glsl */ `
  vec3 cosmicDustSky(vec3 dir,vec3 background,float amount,float time,float grain){
    // The veil sits on the fixed orbital horizon behind all track objects,
    // not around the player's lens or on the actual flight path.
    vec3 sector=vec3(.956,0.,-.292);
    float facing=dot(dir,sector);
    if(facing<.52||dir.y<.025||dir.y>.285)return background;
    float u=dot(dir,vec3(.292,0.,.956));
    float drift=.012*sin(time*.083+u*9.);
    float h=dir.y-.035*u-drift;
    float lanes=max(
      (1.-smoothstep(.009,.025,abs(h-.093)))*.62,
      max(1.-smoothstep(.010,.037,abs(h-.154)),
       (1.-smoothstep(.010,.028,abs(h-.214)))*.55));
    float fragments=smoothstep(.29,.72,grain);
    float horizonFade=smoothstep(.54,.83,facing);
    float thinVeil=lanes*horizonFade*(.28+.72*fragments);
    return background + vec3(.070,.035,.126)*thinVeil*amount;
  }
  vec3 cosmicPlanetSky(vec3 dir, vec3 background) {
    vec3 axis=normalize(vec3(.46,.22,-.86));
    float facing=dot(dir,axis);
    if(facing<.91) return background;
    vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
    vec3 up=cross(right,axis);
    vec2 p=vec2(dot(dir,right),dot(dir,up))/facing;
    vec2 plane=mat2(.96,-.28,.28,.96)*p;
    float ringRadius=length(vec2(plane.x,plane.y/.30));
    float ringAA=max(fwidth(ringRadius),.001);
    float ringEdge=smoothstep(.222-ringAA,.229+ringAA,ringRadius)*
      (1.-smoothstep(.348-ringAA,.362+ringAA,ringRadius));
    float lanes=.56 + .08*sin(ringRadius*85.) + .10*sin(ringRadius*173.);
    float split=1.-.74*smoothstep(.003,.008,.010-abs(ringRadius-.298));
    float ring=ringEdge*lanes*split;
    vec3 ringPaint=mix(vec3(.22,.18,.38),vec3(.59,.47,.73),smoothstep(-.04,.22,plane.x));
    vec3 view=mix(background,ringPaint,ring*.75);
    float radius=length(p), planetAA=max(fwidth(radius),.001);
    float disk=1.-smoothstep(.185-planetAA,.185+planetAA,radius);
    vec2 spherical=plane/.185;
    float normalZ=sqrt(max(0.,1.-dot(spherical,spherical)));
    vec3 normal=vec3(spherical,normalZ);
    float sun=max(0.,dot(normal,normalize(vec3(.70,.60,.20))));
    float cap=clamp(normal.y+.10*normal.z, -1.,1.);
    float weather=.5+.23*sin(cap*24.+sin(spherical.x*5.)*.5)+.13*sin(cap*53.);
    vec3 sphere=mix(vec3(.08,.071,.17),vec3(.46,.36,.64),weather)*(.20+.82*sun);
    sphere+=vec3(.22,.16,.33)*(1.-normalZ)*(1.-normalZ)*(.16+.64*sun);
    view=mix(view,sphere,disk);
    float planetFrontRing=smoothstep(-ringAA,ringAA,-plane.y);
    return mix(view,ringPaint,ring*planetFrontRing*.83);
  }
`;
