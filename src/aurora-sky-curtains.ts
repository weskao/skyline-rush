/** Broad curtains with vertically stretched fibres, evaluated on the existing sky dome. */
export const AURORA_CURTAIN_GLSL = `
  vec3 auroraRibbon(float az, float h, float t, float offset) {
    float drift=az+.027*t+offset;
    float base=.108 + .048*sin(drift*3.0) + .019*sin(drift*8.0-.017*t);
    float loft=.105+.070*(.5+.5*cos(drift*5.0+.02*t));
    float height=h-base;
    float floorMask=smoothstep(-.019,.017,height);
    float head=1.-smoothstep(0.,loft,height);
    float folds=.47+.28*cos(drift*28.0+1.6*sin(drift*7.0)-height*5.0);
    float fibres=.82+.18*sin(drift*71.0+1.2*sin(drift*16.0)+height*4.0);
    float opening=smoothstep(-.48,.77,.31+sin(az*2.0+offset)+.18*cos(az*9.0));
    vec3 crest=mix(vec3(.021,.54,.28),vec3(.116,.23,.59),smoothstep(.022,.145,height));
    return crest*floorMask*head*max(0.,folds)*fibres*opening;
  }
  vec3 atlasAuroraCurtain(vec3 dir,float t,float quality) {
    float az=atan(dir.x,-dir.z);
    vec3 col=auroraRibbon(az,dir.y,t,0.0);
    if(quality>.8)col+=auroraRibbon(az,dir.y-.074,t*.84,1.63)*.48;
    return col*(.72+.28*quality);
  }
`;

export const auroraCurtainDetail = (id:string,preset:string,endless:boolean,quality:string):number =>
  id==='aurora' && preset==='track' && !endless
    ? quality==='high'?1:quality==='medium'?.65:0 : 0;
