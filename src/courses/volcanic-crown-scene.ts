import * as THREE from 'three';
import { createScenicFlame, updateScenicFlow } from '../scenic-flame.ts';
import {
  VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength,
  volcanicWorldPosition, VOLCANIC_CROWN_COURSE_GRAPH, type RouteFrame,
} from './volcanic-crown.ts';
import { VOLCANIC_OBSTACLES, volcanicObstaclePoseAtBase } from './volcanic-crown-obstacles.ts';
import { createVolcanicCraterWall } from './volcanic-crater-look.ts';
import { addVolcanicRoadSurface, seatVolcanicCentreLine } from './volcanic-road-surface.ts';
import { addVolcanicApproachStones, dressVolcanicBasaltRim, hasVolcanicBasaltRim } from './volcanic-basalt-rim.ts';
import { volcanicSkirtMaterial } from './volcanic-ground-skirt.ts';
import { createVolcanicHeatMaterial,styleVolcanicParticle } from './volcanic-atmosphere-look.ts';
import { dressVolcanicDescentWall } from './volcanic-descent-wall.ts';
import { volcanicDescentStone } from './volcanic-descent-stone.ts';
import { dressVolcanicDescentKerbs, hasVolcanicDescentKerbs } from './volcanic-descent-kerbs.ts';
import { dressVolcanicLavaBanks, hasVolcanicLavaBanks } from './volcanic-lava-banks.ts';
import { LAVA_FALL_HAZE, LAVA_FALL_VERTEX } from './volcanic-lava-hillside.ts';
import { addVolcanicGalleryStone } from './volcanic-gallery-stone-material.ts';
import { addVolcanicBankScenery } from './volcanic-bank-scenery.ts';
import { FUMAROLE_OFFSET, FUMAROLE_TOP, volcanicFumaroles } from './volcanic-fumaroles.ts';
import { createVolcanicGallerySteam, dressVolcanicGallery, hasVolcanicGallery } from './volcanic-vent-gallery.ts';

// A map-specific streaming chunk. No renderer/camera/animation loop is created here.
export const VOLCANIC_CHUNK_METERS = 240;
const roadUvOffset = new Map<string, number>();
{
  let start = 0;
  for (const edge of VOLCANIC_CROWN_COURSE_GRAPH.groundRoute) {
    roadUvOffset.set(edge, start);
    start += volcanicEdgeLength(edge);
  }
}
type Quality = 'low' | 'medium' | 'high';
type Chunk = {
  group: THREE.Group;
  update(timeSeconds:number, reducedMotion?:boolean, atmosphereEnabled?:boolean, renderTier?:Quality): void;
  dispose(): void;
};
const LAVA_FRAGMENT = `
uniform float uTime;
#ifdef ATLAS_MOLTEN_RIVER
uniform float uRiverDetail;
uniform float uDistanceOrigin;
#endif
varying vec2 vUv;
varying float vFallAway;
void main(){
  float flow=sin(vUv.y*19.0-uTime*.78+sin(vUv.x*11.0)*.5);
  float cracks=sin(vUv.x*41.0+vUv.y*13.0+uTime*.2);
  float hot=smoothstep(-.5,.85,flow*.7+cracks*.32);
  vec3 rock=vec3(.10,.016,.011),magma=vec3(1.0,.28,.025);
  vec3 base=mix(rock,magma,.45+.55*hot);
  #ifdef ATLAS_MOLTEN_RIVER
  if(uRiverDetail > .5){
    // Irregular cooler crust stays rooted to the bank, while narrow hot
    // filaments move downhill in the existing continuous longitudinal UV.
    float d=vUv.y+uDistanceOrigin;
    float x=vUv.x;
    float bend=.52+.16*sin(d*2.8)+.08*sin(d*5.9+.6);
    float bank=smoothstep(.015,.10,min(x,1.0-x));
    float fork=bend+.19*sin(d*3.6-1.2);
    float core=1.0-smoothstep(.064,.183,abs(x-bend));
    float branch=1.0-smoothstep(.027,.082,abs(x-fork));
    // The basalt shoulder covers the inner bank at low cameras. A shallow
    // outer strand keeps the molten edge visible without making it solid orange.
    float outer=.79+.067*sin(d*2.7+.4)+.032*cos(d*7.0);
    float exposed=1.0-smoothstep(.024,.085,abs(x-outer));
    float heat=clamp((core+branch*.73+exposed*.61)*bank,0.0,1.0);
    float stream=.5+.5*sin(d*42.0-x*17.0-uTime*2.4);
    float grain=.5+.5*sin(d*13.0+x*29.0);
    vec3 crust=mix(vec3(.032,.017,.018),vec3(.21,.042,.012),bank*grain*.8);
    vec3 liquid=mix(vec3(.65,.09,.018),vec3(1.0,.46,.045),stream*.68+.22*grain);
    base=mix(crust,liquid,heat);
  }
  #endif
  gl_FragColor=vec4(${LAVA_FALL_HAZE},1.0);
}
`;
const material=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.94,side:THREE.DoubleSide,flatShading:true});
const to3=(p:readonly number[])=>new THREE.Vector3(p[0],p[1],p[2]);
function ribbon(edgeId:string, from:number, to:number, halfWidth:number,
  rows:number, center=0, drop=0, widthAt?:(s:number)=>number, uvOffset=0, centerAt?:(s:number)=>number):THREE.BufferGeometry {
  const vertices:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(let i=0;i<=rows;i++){
    const s=from+(to-from)*i/rows;
    const f=sampleVolcanicRoute(edgeId,s);
    for(const sign of [-1,1]){
      const lat=(centerAt?.(s)??center)+sign*(widthAt?.(s)??halfWidth);
      vertices.push(...f.point.map((v,k)=>v+f.right[k]*lat-f.up[k]*drop));
      // Absolute distance makes flowing magma continuous across streamed chunks.
      uvs.push(sign<0?0:1,(uvOffset+s)/VOLCANIC_CHUNK_METERS);
    }
    if(i<rows){const v=i*2;indices.push(v,v+1,v+2,v+1,v+3,v+2);}
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}
function shoulder(edgeId:string,from:number,to:number,rows:number,side:number,width:number):THREE.BufferGeometry {
  const positions:number[]=[],indices:number[]=[];
  for(let i=0;i<=rows;i++){
    const frame=sampleVolcanicRoute(edgeId,from+(to-from)*i/rows);
    for(const [lateral,drop] of [[width/2+2,1],[width/2+50,19]]){
      positions.push(...frame.point.map((v,k)=>v+frame.right[k]*side*lateral-frame.up[k]*drop));
    }
    if(i<rows){const v=i*2;indices.push(v,v+1,v+2,v+1,v+3,v+2);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
function addCrater(group:THREE.Group,frame:RouteFrame,rock:THREE.Material,lava:THREE.Material,layered:boolean):THREE.ShaderMaterial {
  const center=to3(frame.point).addScaledVector(to3(frame.right),190).addScaledVector(to3(frame.up),-42);
  const crater=createVolcanicCraterWall(layered,rock);
  crater.name='volcano-crater';crater.position.copy(center);group.add(crater);
  const molten=new THREE.Mesh(new THREE.CircleGeometry(42,48),lava);
  molten.name='crater-lava';molten.rotation.x=-Math.PI/2;
  molten.position.copy(center).add(new THREE.Vector3(0,43,0));
  group.add(molten);
  const light=new THREE.PointLight('#ff5b24',3.2,310,2);
  light.position.copy(center).add(new THREE.Vector3(0,85,0));light.name='crater-glow';
  group.add(light);
  const plume=new THREE.Group();plume.name='eruption-plume';plume.position.copy(center);
  const flame=createScenicFlame();
  const hot=new THREE.Mesh(new THREE.ConeGeometry(18,146,10),flame);
  hot.position.y=116;plume.add(hot);
  group.add(plume);
  return flame;
}
function addArch(group:THREE.Group,frame:RouteFrame,rock:THREE.Material):void {
  const arch=new THREE.Group();arch.name='basalt-arch';
  arch.position.copy(to3(frame.point)).addScaledVector(to3(frame.up),15);
  const forward=to3(frame.forward).negate();
  arch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(to3(frame.right),to3(frame.up),forward));
  const ring=new THREE.Mesh(new THREE.TorusGeometry(32,6,8,40,Math.PI),rock);
  ring.name='arch-span';ring.position.y=9;arch.add(ring);
  for(const side of [-1,1]){
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(6,9,27,8),rock);
    leg.position.set(side*32,-10,0);arch.add(leg);
  }
  group.add(arch);
}
function addFlightGuide(group:THREE.Group,edgeId:string,from:number,to:number,
  rock:THREE.Material):void {
  const len=volcanicEdgeLength(edgeId);
  const isStart=from===0,isEnd=to===len;
  const points=Array.from({length:12},(_,i)=>to3(sampleVolcanicRoute(edgeId,from+(to-from)*i/11).point));
  const path=new THREE.CatmullRomCurve3(points);
  const guide=new THREE.Mesh(new THREE.TubeGeometry(path,32,.25,5,false),
    new THREE.MeshBasicMaterial({color:'#69cbd4',transparent:true,opacity:.55,depthWrite:false}));
  guide.name='aerial-route-guide';group.add(guide);
  for(const [name,s] of [['launch-pad',0],['landing-pad',len]] as const){
    if((s===0&&!isStart)||(s===len&&!isEnd))continue;
    const f=sampleVolcanicRoute(edgeId,s);
    // Permanent, static landing cues remain legible at Low and Reduced Motion.
    const pad=new THREE.Mesh(new THREE.BoxGeometry(26,.9,32),
      new THREE.MeshStandardMaterial({
        color:'#343d40',roughness:.8,emissive:'#319cb0',emissiveIntensity:.35,
      }));
    pad.position.copy(to3(f.point)).addScaledVector(to3(f.up),-.5);
    pad.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(to3(f.right),to3(f.up),to3(f.forward).negate()));
    pad.name=name;
    for(const side of [-1,1]){
      const marker=new THREE.Mesh(new THREE.BoxGeometry(1.1,.12,28),
        new THREE.MeshBasicMaterial({color:'#8ff4ff',toneMapped:false}));
      marker.name='pad-edge-light';marker.position.set(side*11.6,.48,0);
      pad.add(marker);
    }
    group.add(pad);
  }
}
export function createVolcanicCrownChunk(
  edgeId:string,chunkIndex:number,quality:Quality='medium',reducedMotion=false,
  sharedHeatPlane?:THREE.PlaneGeometry,sharedHeatMaterial?:THREE.MeshBasicMaterial,
):Chunk {
  const edge=VOLCANIC_CROWN_EDGES.find(item=>item.id===edgeId);
  if(!edge)throw new Error('Unknown Volcanic Crown edge: '+edgeId);
  if(!Number.isInteger(chunkIndex)||chunkIndex<0||chunkIndex*VOLCANIC_CHUNK_METERS>=volcanicEdgeLength(edgeId))
    throw new RangeError('Invalid Volcanic Crown chunk index');
  const from=chunkIndex*VOLCANIC_CHUNK_METERS;
  const to=Math.min(volcanicEdgeLength(edgeId),from+VOLCANIC_CHUNK_METERS);
  const gallery = hasVolcanicGallery(edgeId, from, to);
  // A few extra cross-sections keep the driving surface flush with the route
  // through crests, hairpins and joins at every graphics tier.
  const rows=Math.ceil((to-from)/4);
  const group=new THREE.Group();group.name=`volcanic-${edgeId}-${chunkIndex}`;
  let disposed=false;
  const roadMat=new THREE.MeshStandardMaterial({
    color:'#342e32',roughness:.88,metalness:.07,side:THREE.DoubleSide,flatShading:true,
  }),rock=volcanicSkirtMaterial(material('#1b1b20'));
  const lavaClock = {value:0};
  let lavaMat: THREE.ShaderMaterial | undefined;
  const craterOrVentMaterial = () => lavaMat ??= new THREE.ShaderMaterial({
    uniforms:{uTime:lavaClock},vertexShader:LAVA_FALL_VERTEX,fragmentShader:LAVA_FRAGMENT,
    side:THREE.DoubleSide,
  });
  let riverMaterial: THREE.ShaderMaterial | undefined;
  let setBankScenery:((detailed:boolean)=>void)|undefined;
  let setRoadGleam: ((active:boolean)=>void) | undefined;
  let setGalleryStone: ((active:boolean)=>void) | undefined;
  let setGalleryCurb: ((detailed:boolean)=>void) | undefined;
  let setGalleryRibFeet: ((detailed:boolean)=>void) | undefined;
  let descentStone: ReturnType<typeof volcanicDescentStone>;
  if(edge.mode!=='flight'){
    const route=VOLCANIC_CROWN_COURSE_GRAPH.groundRoute;
    const index=route.indexOf(edgeId), length=volcanicEdgeLength(edgeId);
    const widthAt=(s:number):number=>{
      const atStart=s<length/2, gap=atStart?s:length-s;
      const neighbor=index<0?undefined:VOLCANIC_CROWN_EDGES.find(item=>item.id===route[index+(atStart?-1:1)]);
      const reach=VOLCANIC_CROWN_COURSE_GRAPH.groundJoinBlend;
      const fraction=neighbor?Math.max(0,1-gap/reach):0;
      return edge.width/2+((neighbor?.width??edge.width)-edge.width)*fraction/4;
    };
    setRoadGleam=addVolcanicRoadSurface(roadMat);
    const road=new THREE.Mesh(ribbon(edgeId,from,to,edge.width/2,rows,0,0,widthAt,roadUvOffset.get(edgeId)??0),roadMat);
    const joins=index<0?[]:[index>0?0:-Infinity,index<route.length-1?length:Infinity];
    seatVolcanicCentreLine(road.geometry,rows,row=>joins.some(at=>Math.abs(from+(to-from)*row/rows-at)<VOLCANIC_CROWN_COURSE_GRAPH.groundJoinBlend));
    road.name='physical-road';group.add(road);
    const bed=new THREE.Mesh(ribbon(edgeId,from,to,edge.width/2+9,rows,0,1.7),rock);
    addVolcanicApproachStones(bed.geometry,edgeId,from,to,edge.width/2);
    bed.name='basalt-road-foundation';group.add(bed);
    const lavaBanks = hasVolcanicLavaBanks(edgeId);
    const descentKerbs = hasVolcanicDescentKerbs(edgeId);
    let coloredShoulder: THREE.MeshStandardMaterial | undefined;
    for(const side of [-1,1]){
      const base = shoulder(edgeId, from, to, rows, side, edge.width);
      const slope = descentKerbs && side < 0
        ? dressVolcanicDescentWall(base, edgeId, from, to, edge.width / 2) : base;
      const dressed = gallery ? dressVolcanicGallery(slope, edgeId, from, to, side, edge.width / 2, quality !== 'low')
        : hasVolcanicBasaltRim(edgeId,side) ? dressVolcanicBasaltRim(slope, edgeId, from, to, side, edge.width / 2)
        : lavaBanks && side > 0 ? dressVolcanicLavaBanks(slope, edgeId, from, to, edge.width / 2)
        : descentKerbs ? dressVolcanicDescentKerbs(slope, edgeId, from, to, side, edge.width / 2) : slope;
      const shoulderMaterial = dressed.hasAttribute('color') ? (coloredShoulder ??= new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .94, side: THREE.DoubleSide, flatShading: true,
      })) : rock;
      if (gallery && quality !== 'low' && !setGalleryStone) {
        const { point, right } = sampleVolcanicRoute(edgeId, (from + to) / 2);
        setGalleryStone = addVolcanicGalleryStone(shoulderMaterial, point, right);
      }
      const terrain = new THREE.Mesh(dressed, shoulderMaterial);
      terrain.name=side===1?'right-terrain':'left-terrain';group.add(terrain);
      if(side<0)descentStone=volcanicDescentStone(terrain);
      if (gallery && side === 1) {
        setGalleryRibFeet = dressed.userData.setVolcanicRibFootTier;
        setGalleryCurb = dressed.userData.setVolcanicGalleryCurbTier;
      }
    }
    riverMaterial = new THREE.ShaderMaterial({
      defines:{ATLAS_MOLTEN_RIVER:''},
      uniforms:{uTime:lavaClock,uRiverDetail:{value:0},
        uDistanceOrigin:{value:(roadUvOffset.get(edgeId)??0)/VOLCANIC_CHUNK_METERS}},
      vertexShader:LAVA_FALL_VERTEX,fragmentShader:LAVA_FRAGMENT,side:THREE.DoubleSide,
    });
    // At the two overflow joins, ease the lava ribbon to the same centre
    // on both sides. Keep the 22 m width, drop, strip UVs and earlier joins.
    const reach=VOLCANIC_CROWN_COURSE_GRAPH.groundJoinBlend;
    const moltenCentre=(s:number)=>47+(edgeId==='ground-6'||
      (edgeId==='ground-5'&&s>length-reach)||(edgeId==='ground-7'&&s<reach)
      ?widthAt(s):edge.width/2);
    const lava=new THREE.Mesh(ribbon(edgeId,from,to,11,rows,edge.width/2+47,18,undefined,0,moltenCentre),riverMaterial);
    setBankScenery=addVolcanicBankScenery(bed.geometry,lava.geometry,edgeId,from,to,edge.width/2);
    lava.name='lava-river';group.add(lava);
  }else addFlightGuide(group,edgeId,from,to,rock);
  let flame:THREE.ShaderMaterial|undefined;
  if(edgeId==='ground-4'&&from<=volcanicEdgeLength(edgeId)*.75&&to>volcanicEdgeLength(edgeId)*.75)
    flame=addCrater(group,sampleVolcanicRoute(edgeId,volcanicEdgeLength(edgeId)*.75),rock,craterOrVentMaterial(),quality!=='low');
  if(edgeId==='ground-7'&&from<=volcanicEdgeLength(edgeId)*.55&&to>volcanicEdgeLength(edgeId)*.55)
    addArch(group,sampleVolcanicRoute(edgeId,volcanicEdgeLength(edgeId)*.55),rock);
  // Ash/heat are off the road decision corridor. Quality changes their
  // cost only, never whether a collision mesh is drawn.
  const ashCount=quality==='high'?32:quality==='medium'?12:0;
  const ash=ashCount?new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(
      Array.from({length:ashCount},(_,i)=>{
        const f=sampleVolcanicRoute(edgeId,from+(to-from)*(i+.5)/ashCount);
        return [f.point[0]+f.right[0]*(edge.width/2+62),f.point[1]+28+i%9,
          f.point[2]+f.right[2]*(edge.width/2+62)];
      }).flat(),3)),
    new THREE.PointsMaterial({color:'#998a81',size:quality==='high'?12:8,
      transparent:true,opacity:.23,depthWrite:false})):null;
  if(ash){styleVolcanicParticle(ash.material,'ash');ash.name='volcanic-ash';group.add(ash);}
  const vents = volcanicFumaroles(edgeId, from);
  const steam = quality === 'low' ? null : gallery ? createVolcanicGallerySteam(edgeId, from, edge.width / 2)
    : vents.length ? createVolcanicGallerySteam(edgeId, from, edge.width / 2, vents, FUMAROLE_OFFSET, FUMAROLE_TOP) : null;
  if (steam) group.add(steam);
  const shimmer=quality==='low'||steam?null:new THREE.Mesh(
    sharedHeatPlane??new THREE.PlaneGeometry(14,8),sharedHeatMaterial??createVolcanicHeatMaterial());
  if(shimmer){
    const f=sampleVolcanicRoute(edgeId,(from+to)/2);
    shimmer.position.copy(to3(f.point)).addScaledVector(to3(f.right),edge.width/2+25)
      .addScaledVector(to3(f.up),5);
    shimmer.name='heat-shimmer';group.add(shimmer);
  }
  const lavaGlow=quality==='low'?.7:quality==='medium'?1.1:1.55;
  const lavaLight=edge.mode==='flight'?null:new THREE.PointLight('#ff743b',lavaGlow,95,2);
  if(lavaLight){
    const f=sampleVolcanicRoute(edgeId,(from+to)/2);
    lavaLight.position.copy(to3(f.point)).addScaledVector(to3(f.right),edge.width/2+23)
      .addScaledVector(to3(f.up),6);
    lavaLight.name='lava-reflection-light';group.add(lavaLight);
  }
  const obstacleMeshes: {item:typeof VOLCANIC_OBSTACLES[number],mesh:THREE.Mesh,base:ReturnType<typeof volcanicWorldPosition>,warning?:THREE.Mesh}[]=[];
  for(const item of VOLCANIC_OBSTACLES.filter(o=>o.edgeId===edgeId&&o.s>=from&&o.s<to)){
    const geometry=item.kind==='boulder'||item.kind==='rockfall'
      ?new THREE.IcosahedronGeometry(item.radius,2)
      :new THREE.CylinderGeometry(item.radius,item.radius,.24,24);
    const solid=item.kind==='fissure'||item.kind==='vent'?craterOrVentMaterial():rock;
    const mesh=new THREE.Mesh(geometry,solid);
    const frame=sampleVolcanicRoute(edgeId,item.s);
    if(item.kind==='fissure'||item.kind==='vent')
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to3(frame.up));
    const base=volcanicWorldPosition(item.edgeId,item.s,item.lateral);
    const obstacle:{item:typeof item,mesh:THREE.Mesh,base:typeof base,warning?:THREE.Mesh}={item,mesh,base};
    mesh.name=item.id;group.add(mesh);obstacleMeshes.push(obstacle);
    if(item.kind==='rockfall'||item.kind==='vent'){
      const warning=new THREE.Mesh(new THREE.RingGeometry(item.radius+1,item.radius+2,28),
        new THREE.MeshBasicMaterial({color:'#ffaa39',side:THREE.DoubleSide}));
      warning.name=`${item.id}-warning`;
      warning.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),to3(frame.up));
      warning.position.set(...base).addScaledVector(to3(frame.up),.12);
      group.add(warning);obstacle.warning=warning;
    }
  }
  const sparkCount=edge.mode==='flight'||quality==='low'?0:quality==='high'?36:14;
  const sparkBases=new Float32Array(sparkCount*3),sparkDrift=new Float32Array(sparkCount*3);
  for(let i=0;i<sparkCount;i++){
    const f=sampleVolcanicRoute(edgeId,from+(to-from)*(i+.5)/sparkCount);
    const source=to3(f.point).addScaledVector(to3(f.right),edge.width/2+47+(i%3-1)*2)
      .addScaledVector(to3(f.up),-17.8); // shares the -18 m lava ribbon below the shoulder
    source.toArray(sparkBases,i*3);
    sparkDrift.set([f.right[0],f.right[2],i],i*3);
  }
  const emberClock = {value:0};
  const sparks=sparkCount?new THREE.Points(new THREE.BufferGeometry()
    .setAttribute('position',new THREE.BufferAttribute(sparkBases,3))
    .setAttribute('atlasEmberDrift',new THREE.BufferAttribute(sparkDrift,3)),
    new THREE.PointsMaterial({color:'#ff9040',size:2.5,transparent:true,opacity:.65,depthWrite:false})):null;
  if(sparks){
    styleVolcanicParticle(sparks.material,'ember',emberClock);
    sparks.name='volcanic-embers';group.add(sparks);
    sparks.geometry.computeBoundingSphere();
    sparks.geometry.boundingSphere!.radius+=25; // conservatively cull the entire rise and outward drift
  }
  function update(timeSeconds:number,reduce=reducedMotion,atmosphereEnabled=true,renderTier=quality,renderDescentDetail=true):void {
    if(disposed)return;
    if(renderDescentDetail)descentStone?.setDetailed(renderTier!=='low');
    setGalleryRibFeet?.(renderTier!=='low');
    setGalleryCurb?.(renderTier!=='low');
    setBankScenery?.(renderTier!=='low');
    const time=Number.isFinite(timeSeconds)?timeSeconds:0;
    lavaClock.value=reduce?0:time;
    const showAtmosphere = !reduce && atmosphereEnabled;
    if(riverMaterial) riverMaterial.uniforms.uRiverDetail.value=atmosphereEnabled?1:0;
    setRoadGleam?.(atmosphereEnabled);
    setGalleryStone?.(atmosphereEnabled);
    if(sparks){
      sparks.visible=showAtmosphere;
      if(showAtmosphere)emberClock.value=Math.floor(Math.max(0,time)*30)/30;
    }
    if(ash){ash.visible=showAtmosphere;if(showAtmosphere)ash.position.y=Math.sin(time*.2)*1.3;}
    if(shimmer){shimmer.visible=showAtmosphere;if(showAtmosphere)shimmer.scale.y=1+Math.sin(time*.7)*.09;}
    if (steam) {
      steam.visible = showAtmosphere;
      steam.material.uniforms.flowTime.value = steam.visible ? time : 0;
    }
    if(lavaLight)lavaLight.intensity=lavaGlow+(reduce?0:Math.sin(time*.9)*.14);
    if(flame)updateScenicFlow(flame,time,reduce);
    for(const {item,mesh,base,warning} of obstacleMeshes){
      const pose=volcanicObstaclePoseAtBase(item,time,base);
      mesh.position.set(...pose.point);
      // Physics and rendered hazard share the same active/warning timeline.
      mesh.visible=pose.active;
      if(warning)warning.visible=pose.warning;
    }
  }
  function dispose():void {
    if(disposed)return;
    disposed=true;group.parent?.remove(group);
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
    descentStone?.retainMaterials(materials);
    group.traverse(o=>{
      if(o instanceof THREE.Mesh||o instanceof THREE.Points){
        // The race releases the shared heat template after all chunks are retired.
        if(o.geometry!==sharedHeatPlane)geometries.add(o.geometry);
        const list=Array.isArray(o.material)?o.material:[o.material];
        list.forEach(m=>{if(m!==sharedHeatMaterial)materials.add(m);});
      }
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.clear();
  }
  // A medium scaffold can seed a Low race; only the first real tier may allocate this optional detail.
  update(0,reducedMotion,quality!=='low',quality,false);
  return {group,update,dispose};
}
