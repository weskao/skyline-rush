import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, MathUtils,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3,
} from 'three';
import { CIRCUIT_LENGTH, CIRCUIT_RADIUS, CIRCUIT_TRACK, circuitDistance, circuitFrame } from './circuit-track.ts';
import { seededRng } from './rng.ts';

const FULL_TURN = Math.PI * 2;
const ARCS = [[900, 1190], [1380, 1670]] as const;
const TRANSITION = 50, ROCKS_PER_ARC = 24, SEA_LEVEL = -.17;
const VERGE_STEP = 13, VERGE_OPEN = [820, 1700] as const;
const SEA_RADII = [-.7, 4, 28, 85, 210, 450, 990, 1650, 3135] as const;

function prepareCoast(land: CircleGeometry): Float32Array {
  const positions = land.attributes.position;
  const {segments, radius} = land.parameters;
  const radii = new Float32Array(segments);
  for (let i = 0; i < segments; i++) {
    // CircleGeometry's +Y becomes world -Z after the original ground rotation.
    const angle = i * FULL_TURN / segments;
    const distance = circuitDistance((Math.PI - angle) * CIRCUIT_RADIUS);
    let reach = 0;
    for (const [start,end] of ARCS) {
      reach = Math.max(reach, MathUtils.smoothstep(distance,start,start+TRANSITION)
        * (1-MathUtils.smoothstep(distance,end-TRANSITION,end)));
    }
    if (reach) {
      // Keep the original roadway (+12 m), a generous shoulder and an irregular edge.
      const shore = CIRCUIT_RADIUS + 25.5 + 1.6*Math.sin(distance*.064) + .7*Math.sin(distance*.117);
      const next = MathUtils.lerp(radius,shore,reach);
      positions.setXY(i+1, next*Math.cos(angle), next*Math.sin(angle));
    }
    // Derive water and rock chords from the actual stored float32 land vertices.
    radii[i] = Math.hypot(positions.getX(i+1),positions.getY(i+1));
  }
  // Arc constraints never cross the seam; the original duplicate vertex remains valid.
  positions.needsUpdate = true;
  land.computeBoundingSphere();
  return radii;
}

function makeSea(radii: Float32Array): Mesh<BufferGeometry,MeshBasicMaterial> {
  const n=radii.length, count=n*SEA_RADII.length;
  const vertices=new Float32Array(count*3), colors=new Float32Array(vertices.length);
  const shoreOffsets=new Float32Array(count);
  const indices=new Uint16Array((SEA_RADII.length-1)*n*6);
  const shallow=new Color('#486b6b'), offshore=new Color('#304d58'), shade=new Color();
  let j=0;
  for(let ring=0;ring<SEA_RADII.length;ring++){
    const offset=SEA_RADII[ring]!, dark=1-Math.exp(-Math.max(offset,0)/165);
    for(let i=0;i<n;i++){
      const a=i*FULL_TURN/n, radius=radii[i]!+offset, inner=ring*n+i, pos=inner*3;
      shoreOffsets[inner]=offset;
      vertices[pos]=CIRCUIT_RADIUS+Math.cos(a)*radius;
      vertices[pos+1]=SEA_LEVEL;
      vertices[pos+2]=-Math.sin(a)*radius;
      const swell=.041*Math.sin(5*a+offset*.019)+.019*Math.sin(11*a-offset*.014);
      shade.copy(shallow).lerp(offshore,dark).multiplyScalar(1+swell).toArray(colors,pos);
      if(ring===SEA_RADII.length-1)continue;
      const next=ring*n+(i+1)%n;
      indices[j++]=inner;indices[j++]=inner+n;indices[j++]=next;
      indices[j++]=next;indices[j++]=inner+n;indices[j++]=next+n;
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(vertices,3));
  geometry.setAttribute('color',new BufferAttribute(colors,3));
  geometry.setAttribute('harborShoreOffset',new BufferAttribute(shoreOffsets,1));
  geometry.setIndex(new BufferAttribute(indices,1));
  geometry.computeBoundingSphere();
  const mesh=new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,fog:true}));
  mesh.name='Harbor rocky waterfront sea';
  return mesh;
}

function shoreChordRadius(distance:number,radii:Float32Array):number{
  const step=FULL_TURN/radii.length;
  const sample=MathUtils.euclideanModulo(Math.PI-distance/CIRCUIT_RADIUS,FULL_TURN)/step;
  const i=Math.floor(sample), angle=(sample-i)*step;
  const r0=radii[i]!, r1=radii[(i+1)%radii.length]!;
  return r0*r1*Math.sin(step)/(r0*Math.sin(angle)+r1*Math.sin(step-angle));
}

const LUMP=new IcosahedronGeometry(1,0).getAttribute('position');
type Paint=(shade:Color,height:number,up:number)=>void;

function makeRocks(radii:Float32Array){
  const vertices:number[]=[], colors:number[]=[], shade=new Color();
  function lump(d:number,outward:number,[width,depth,height]:readonly number[],a:number,baseMix:number,rise:number,paint:Paint,buried=-2){
    const {point,right,forward}=circuitFrame(d), c=Math.cos(a), s=Math.sin(a);
    for(let k=0;k<LUMP.count;k++){
      // Faces wholly under the turf are never submitted.
      const face=k-k%3;
      if(Math.max(LUMP.getY(face),LUMP.getY(face+1),LUMP.getY(face+2))<=buried)continue;
      const x=LUMP.getX(k),y=LUMP.getY(k),z=LUMP.getZ(k);
      const irregular=1+.13*Math.sin(7*x+3*y-5*z+3*baseMix);
      const along=(x*c-z*s)*width!*irregular, across=-(x*s+z*c)*depth!*irregular;
      const yr=rise+height!*y*irregular;
      vertices.push(point.x+forward[0]*along-right[0]*(outward+across),yr,point.z+forward[2]*along-right[2]*(outward+across));
      paint(shade,yr,y);
      colors.push(shade.r,shade.g,shade.b);
    }
  }
  let random=seededRng(CIRCUIT_TRACK.seed,'harbor-rocky-shore-stage');
  const granite=new Color('#615d55'), ochre=new Color('#83725c'), wet=new Color('#364746');
  for(const [from,to] of ARCS)for(let i=0;i<ROCKS_PER_ARC;i++){
    const d=from+55+(i+.5)*(to-from-110)/ROCKS_PER_ARC+(random()-.5)*3.7;
    // Each lump straddles the polygon shore, not a guessed camera-relative point.
    const outward=shoreChordRadius(d,radii)-CIRCUIT_RADIUS+(random()-.5)*2;
    const size=[2.3+random()*3,1.5+random()*2.3,.7+random()*1.33], a=(random()-.5)*1.1, baseMix=random();
    lump(d,outward,size,a,baseMix,.19,(tone,height,up)=>tone.copy(granite).lerp(ochre,.8*baseMix)
      .lerp(wet,.78*(1-MathUtils.smoothstep(height,-.1,.42))).multiplyScalar(.95+.1*MathUtils.smoothstep(up,-.4,.75)));
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.computeBoundingSphere();
  const shore={count:vertices.length/3,sphere:geometry.boundingSphere!.clone()};
  // Medium/High: low coastal scrub and pale boulders past both rails, in this same draw.
  random=seededRng(CIRCUIT_TRACK.seed,'harbor-verge-stage');
  const scrub=['#6f6d3c','#a3823d','#7f5a36','#858050'].map(tone=>new Color(tone)), stone=new Color('#938c7f');
  const soft:number[]=[];
  for(const outer of [false,true])for(let at=0;at<CIRCUIT_LENGTH;at+=VERGE_STEP){
    const d=at+random()*VERGE_STEP, line=15.8+14*random()**2, bushes=2+Math.floor(random()*2.5), boulder=random()<.4;
    // The harbour side stays open wherever the driver looks across it to the surf and berths.
    if(outer&&d>VERGE_OPEN[0]&&d<VERGE_OPEN[1])continue;
    const tint=scrub[Math.floor(random()*scrub.length)]!;
    for(let i=0;i<bushes+Number(boulder);i++){
      const rock=i===bushes, grow=.6+.7*random(), mix=random();
      const size=rock?[1.6*grow,1.1*grow,grow]:[1.15*grow,grow,1.1*grow], first=vertices.length;
      const along=d+(random()-.5)*6, side=line+(random()-.5)*2.6+(rock?1:0);
      lump(along,outer?side:-side,size,random()*3,mix,-.09,(color,_,up)=>rock
        ? color.copy(stone).multiplyScalar(.85+.1*mix)
        : color.copy(tint).lerp(scrub[0]!,.5*mix).multiplyScalar(.42+.62*MathUtils.smoothstep(up,-.1,.85)),0);
      if(rock)continue;
      // Rounded normals keep a bush from shading like one more stone.
      const {point,right}=circuitFrame(along), out=outer?side:-side;
      for(let k=first;k<vertices.length;k+=3)soft.push(k,vertices[k]!-point.x+right[0]*out,vertices[k+1]!+.5,vertices[k+2]!-point.z+right[2]*out);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const normal=geometry.getAttribute('normal'), dir=new Vector3();
  for(let k=0;k<soft.length;k+=4){
    dir.set(soft[k+1]!,soft[k+2]!,soft[k+3]!).normalize();
    normal.setXYZ(soft[k]!/3,dir.x,dir.y,dir.z);
  }
  geometry.computeBoundingSphere();
  const whole=geometry.boundingSphere!;
  const rocks=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.96}));
  rocks.name='Harbor rocky waterfront rocks';
  function setVerge(shown:boolean){
    geometry.setDrawRange(0,shown?Infinity:shore.count);
    geometry.boundingSphere=shown?whole:shore.sphere;
  }
  setVerge(false);
  return {rocks,shoreCount:shore.count,setVerge};
}

// Scalar value noise: breaks the crests into clumps without a texture. Lattice-cell hashing keeps it stable in time.
const SURF_NOISE=`float harborHash(float x,float z){
  float a=fract(x*.1031),b=fract(z*.1031),d=a*(b+33.33)+(b+a)*(a+33.33);
  return fract((a+b+d+d)*(a+d));
}
float harborNoise(float x,float z){
  float i=floor(x),j=floor(z),u=smoothstep(0.,1.,x-i),v=smoothstep(0.,1.,z-j);
  return mix(mix(harborHash(i,j),harborHash(i+1.,j),u),mix(harborHash(i,j+1.),harborHash(i+1.,j+1.),u),v);
}
`;

/** Add broken wave crests to the existing opaque sea. Low keeps its stock shader. */
function prepareHarborSurf(material:MeshBasicMaterial){
  const clock={value:0};
  let detailed=false, held=false, offset=0;
  material.customProgramCacheKey=()=>detailed?'harbor-surf-v2':'harbor-sea-low';
  material.onBeforeCompile=shader=>{
    if(!detailed)return;
    shader.uniforms.harborSurfTime=clock;
    shader.vertexShader='attribute float harborShoreOffset; varying float vHarborShore; varying vec2 vHarborSea;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvHarborShore=harborShoreOffset;vHarborSea=position.xz;');
    shader.fragmentShader='uniform float harborSurfTime; varying float vHarborShore; varying vec2 vHarborSea;\n'+SURF_NOISE+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float edge=max(0.,vHarborShore), texel=fwidth(vHarborShore);
        float warp=sin(dot(vHarborSea,vec2(.034,.045)));
        float foam=0.;
        if(edge<48.){
          float clump=harborNoise(vHarborSea.x*.09,vHarborSea.y*.09);
          float lace=harborNoise(vHarborSea.x*.43,vHarborSea.y*.43);
          float reach=smoothstep(1.,5.,edge)*(1.-smoothstep(22.,48.,edge));
          float wave=sin(edge*.44+clump*6.+harborSurfTime*.76);
          float crest=smoothstep(.4,.9,wave+.7*(lace-.5))*smoothstep(.3,.58,clump*.6+lace*.4)*reach;
          float run=1.8+1.1*sin(harborSurfTime*.52+clump*9.);
          float swash=(1.-smoothstep(run,run+1.6,edge))*smoothstep(.22,.6,lace);
          // Far water spans metres per pixel: keep a still tone, spread over the pixel, whitest at the waterline.
          float span=24.+texel, soft=mix(smoothstep(.35,.75,clump),.5,smoothstep(5.,14.,texel));
          float far=soft*(20./span*(1.-smoothstep(4.,span,edge))+.22*reach);
          foam=mix(max(crest,swash),far,smoothstep(3.,9.,texel));
        }
        float openWater=(1.-smoothstep(40.,115.,edge))*smoothstep(4.,20.,edge);
        float swell=.5+.5*sin(dot(vHarborSea,vec2(.07,.16))+warp*.7+harborSurfTime*.74);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.8),max(.8*foam,.1*openWater*smoothstep(.48,.96,swell)));
      `);
  };
  return (next:boolean,time:number,reduced:boolean)=>{
    if(next!==detailed){detailed=next;material.needsUpdate=true;}
    if(!detailed)return;
    const at=Number.isFinite(time)?time:0;
    if(reduced){held=true;}
    else{
      if(held){offset=clock.value-at;held=false;}
      clock.value=at+offset;
    }
  };
}

/** Once per selected scene. The caller's land material, scene transform and road remain unchanged. */
export function prepareHarborRockyWaterfront(land:CircleGeometry){
  const radii=prepareCoast(land), {rocks,shoreCount,setVerge}=makeRocks(radii);
  const positions=rocks.geometry.getAttribute('position');
  const color=rocks.geometry.getAttribute('color') as BufferAttribute;
  let stock: Float32Array | undefined, shaded: Float32Array | undefined;
  let detailed=false;
  function setRockFootTone(next: boolean) {
    if(next===detailed)return;
    if(!stock || !shaded){
      stock=(color.array as Float32Array).slice();
      shaded=stock.slice();
      const slate=new Color('#27393f');
      for(let i=0;i<shoreCount;i++){
        const height=positions.getY(i);
        const blend=.65*(1-MathUtils.smoothstep(height,-.12,.42));
        if(!blend)continue;
        const k=i*3;
        shaded[k]=MathUtils.lerp(stock[k]!,slate.r,blend);
        shaded[k+1]=MathUtils.lerp(stock[k+1]!,slate.g,blend);
        shaded[k+2]=MathUtils.lerp(stock[k+2]!,slate.b,blend);
      }
    }
    // Reuse the same GPU attribute; the dry upper faces stay as authored.
    (color.array as Float32Array).set(next?shaded:stock);
    color.clearUpdateRanges();
    color.addUpdateRange(0,positions.count*3);
    color.needsUpdate=true;
    setVerge(next);
    detailed=next;
  }
  const sea=makeSea(radii),updateSurf=prepareHarborSurf(sea.material);
  return {sea,rocks,setRockFootTone,updateSurf};
}
