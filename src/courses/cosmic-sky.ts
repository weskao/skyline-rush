// The backdrop direction is world-fixed: turning the car crosses behind the
// horizon instead of dragging the planet along the chase camera.
export const COSMIC_PLANET_GLSL = /* glsl */ `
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
