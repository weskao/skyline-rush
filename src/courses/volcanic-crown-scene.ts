import * as THREE from 'three';
import { createScenicFlame, updateScenicFlow } from '../scenic-flame.ts';
import {
  VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength,
  volcanicWorldPosition, VOLCANIC_CROWN_COURSE_GRAPH, type RouteFrame,
} from './volcanic-crown.ts';
import { VOLCANIC_OBSTACLES, volcanicObstaclePose } from './volcanic-crown-obstacles.ts';
import { addVolcanicRoadSurface } from './volcanic-road-surface.ts';
import { dressVolcanicBasaltRim, hasVolcanicBasaltRim } from './volcanic-basalt-rim.ts';
import { styleVolcanicHeat,styleVolcanicParticle } from './volcanic-atmosphere-look.ts';
import { dressVolcanicDescentKerbs, hasVolcanicDescentKerbs } from './volcanic-descent-kerbs.ts';
import { dressVolcanicLavaBanks, hasVolcanicLavaBanks } from './volcanic-lava-banks.ts';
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
  update(timeSeconds:number, reducedMotion?:boolean, atmosphereEnabled?:boolean): void;
  dispose(): void;
};
const LAVA_VERTEX = `
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
`;
const LAVA_FRAGMENT = `
uniform float uTime;
varying vec2 vUv;
void main(){
  float flow=sin(vUv.y*19.0-uTime*.78+sin(vUv.x*11.0)*.5);
  float cracks=sin(vUv.x*41.0+vUv.y*13.0+uTime*.2);
  float hot=smoothstep(-.5,.85,flow*.7+cracks*.32);
  vec3 rock=vec3(.10,.016,.011),magma=vec3(1.0,.28,.025);
  gl_FragColor=vec4(mix(rock,magma,.45+.55*hot),1.0);
}
`;
const material=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.94,side:THREE.DoubleSide,flatShading:true});
const to3=(p:readonly number[])=>new THREE.Vector3(p[0],p[1],p[2]);
function ribbon(edgeId:string, from:number, to:number, halfWidth:number,
  rows:number, center=0, drop=0, widthAt?:(s:number)=>number, uvOffset=0):THREE.BufferGeometry {
  const vertices:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(let i=0;i<=rows;i++){
    const s=from+(to-from)*i/rows;
    const f=sampleVolcanicRoute(edgeId,s);
    for(const sign of [-1,1]){
      const lat=center+sign*(widthAt?.(s)??halfWidth);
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
function addCrater(group:THREE.Group,frame:RouteFrame,rock:THREE.Material,lava:THREE.Material):THREE.ShaderMaterial {
  const center=to3(frame.point).addScaledVector(to3(frame.right),190).addScaledVector(to3(frame.up),-42);
  const profile=[[210,0],[160,20],[120,70],[78,116],[50,103],[37,62],[25,40]]
    .map(([r,y])=>new THREE.Vector2(r,y));
  const crater=new THREE.Mesh(new THREE.LatheGeometry(profile,56),rock);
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
  }),rock=material('#1b1b20');
  const lavaMat=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0}},vertexShader:LAVA_VERTEX,fragmentShader:LAVA_FRAGMENT,
    side:THREE.DoubleSide,
  });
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
    addVolcanicRoadSurface(roadMat);
    const road=new THREE.Mesh(ribbon(edgeId,from,to,edge.width/2,rows,0,0,widthAt,roadUvOffset.get(edgeId)??0),roadMat);
    road.name='physical-road';group.add(road);
    const bed=new THREE.Mesh(ribbon(edgeId,from,to,edge.width/2+9,rows,0,1.7),rock);
    bed.name='basalt-road-foundation';group.add(bed);
    const basalt = hasVolcanicBasaltRim(edgeId);
    const lavaBanks = hasVolcanicLavaBanks(edgeId);
    const descentKerbs = hasVolcanicDescentKerbs(edgeId);
    let coloredShoulder: THREE.MeshStandardMaterial | undefined;
    for(const side of [-1,1]){
      const slope = shoulder(edgeId, from, to, rows, side, edge.width);
      const dressed = gallery ? dressVolcanicGallery(slope, edgeId, from, to, side, edge.width / 2)
        : basalt ? dressVolcanicBasaltRim(slope, edgeId, from, to, side, edge.width / 2)
        : lavaBanks && side > 0 ? dressVolcanicLavaBanks(slope, edgeId, from, to, edge.width / 2)
        : descentKerbs ? dressVolcanicDescentKerbs(slope, edgeId, from, to, side, edge.width / 2) : slope;
      const shoulderMaterial = dressed.hasAttribute('color') ? (coloredShoulder ??= new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: .94, side: THREE.DoubleSide, flatShading: true,
      })) : rock;
      const terrain = new THREE.Mesh(dressed, shoulderMaterial);
      terrain.name=side===1?'right-terrain':'left-terrain';group.add(terrain);
    }
    const lava=new THREE.Mesh(ribbon(edgeId,from,to,11,rows,edge.width/2+47,18),lavaMat);
    lava.name='lava-river';group.add(lava);
  }else addFlightGuide(group,edgeId,from,to,rock);
  let flame:THREE.ShaderMaterial|undefined;
  if(edgeId==='ground-4'&&from<=volcanicEdgeLength(edgeId)*.75&&to>volcanicEdgeLength(edgeId)*.75)
    flame=addCrater(group,sampleVolcanicRoute(edgeId,volcanicEdgeLength(edgeId)*.75),rock,lavaMat);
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
  const steam = gallery && quality !== 'low' ? createVolcanicGallerySteam(edgeId, from, edge.width / 2) : null;
  if (steam) group.add(steam);
  const shimmer=quality==='low'||gallery?null:new THREE.Mesh(
    new THREE.PlaneGeometry(14,8),new THREE.MeshBasicMaterial({
      color:'#ee7c38',transparent:true,opacity:.08,depthWrite:false,side:THREE.DoubleSide,
      forceSinglePass:true, // a plane never shows both faces at one pixel: the back-then-front passes would repeat each other
    }));
  if(shimmer){
    styleVolcanicHeat(shimmer.material);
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
  const obstacleMeshes: {item:typeof VOLCANIC_OBSTACLES[number],mesh:THREE.Mesh}[]=[];
  for(const item of VOLCANIC_OBSTACLES.filter(o=>o.edgeId===edgeId&&o.s>=from&&o.s<to)){
    const geometry=item.kind==='boulder'||item.kind==='rockfall'
      ?new THREE.IcosahedronGeometry(item.radius,2)
      :new THREE.CylinderGeometry(item.radius,item.radius,.24,24);
    const solid=item.kind==='fissure'||item.kind==='vent'?lavaMat:rock;
    const mesh=new THREE.Mesh(geometry,solid);
    const frame=sampleVolcanicRoute(edgeId,item.s);
    if(item.kind==='fissure'||item.kind==='vent')
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to3(frame.up));
    mesh.name=item.id;group.add(mesh);obstacleMeshes.push({item,mesh});
    if(item.kind==='rockfall'||item.kind==='vent'){
      const warning=new THREE.Mesh(new THREE.RingGeometry(item.radius+1,item.radius+2,28),
        new THREE.MeshBasicMaterial({color:'#ffaa39',side:THREE.DoubleSide}));
      warning.name=`${item.id}-warning`;
      warning.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),to3(frame.up));
      warning.position.copy(to3(volcanicWorldPosition(edgeId,item.s,item.lateral)))
        .addScaledVector(to3(frame.up),.12);
      group.add(warning);
    }
  }
  const sparkCount=edge.mode==='flight'||quality==='low'?0:quality==='high'?36:14;
  const sparkBases=new Float32Array(sparkCount*3),sparkRight=new Float32Array(sparkCount*2);
  for(let i=0;i<sparkCount;i++){
    const f=sampleVolcanicRoute(edgeId,from+(to-from)*(i+.5)/sparkCount);
    const source=to3(f.point).addScaledVector(to3(f.right),edge.width/2+47+(i%3-1)*2)
      .addScaledVector(to3(f.up),-17.8); // shares the -18 m lava ribbon below the shoulder
    source.toArray(sparkBases,i*3);
    sparkRight[i*2]=f.right[0];sparkRight[i*2+1]=f.right[2];
  }
  const sparkPos=new THREE.BufferAttribute(sparkBases.slice(),3).setUsage(THREE.DynamicDrawUsage);
  const sparks=sparkCount?new THREE.Points(new THREE.BufferGeometry().setAttribute('position',sparkPos),
    new THREE.PointsMaterial({color:'#ff9040',size:2.5,transparent:true,opacity:.65,depthWrite:false})):null;
  let sparkTick=-1;
  if(sparks){
    styleVolcanicParticle(sparks.material,'ember');
    sparks.name='volcanic-embers';group.add(sparks);
    sparks.geometry.computeBoundingSphere();
    sparks.geometry.boundingSphere!.radius+=25; // conservatively cull the entire rise and outward drift
  }
  const warnings=group.children.filter(c=>c.name.endsWith('-warning'));
  function update(timeSeconds:number,reduce=reducedMotion,atmosphereEnabled=true):void {
    if(disposed)return;
    const time=Number.isFinite(timeSeconds)?timeSeconds:0;
    lavaMat.uniforms.uTime.value=reduce?0:time;
    const showAtmosphere = !reduce && atmosphereEnabled;
    if(sparks){
      sparks.visible=showAtmosphere;
      const tick=Math.floor(Math.max(0,time)*30);
      if(showAtmosphere&&tick!==sparkTick){
        sparkTick=tick;
        for(let i=0;i<sparkCount;i++){
          const age=(tick/30/(2.8+(i%5)*.29)+i*.61803398875)%1;
          const climb=1-Math.pow(1-age,2),wind=6*age+Math.sin((i+1)*2+age*12)*age*1.5;
          sparkPos.setXYZ(i,sparkBases[i*3]+sparkRight[i*2]*wind,
            sparkBases[i*3+1]+climb*(10+i%8),sparkBases[i*3+2]+sparkRight[i*2+1]*wind);
        }
        sparkPos.needsUpdate=true;
      }
    }
    if(ash){ash.visible=showAtmosphere;if(showAtmosphere)ash.position.y=Math.sin(time*.2)*1.3;}
    if(shimmer){shimmer.visible=showAtmosphere;if(showAtmosphere)shimmer.scale.y=1+Math.sin(time*.7)*.09;}
    if (steam) {
      steam.visible = showAtmosphere;
      steam.material.uniforms.flowTime.value = steam.visible ? time : 0;
    }
    if(lavaLight)lavaLight.intensity=lavaGlow+(reduce?0:Math.sin(time*.9)*.14);
    if(flame)updateScenicFlow(flame,time,reduce);
    for(const {item,mesh} of obstacleMeshes){
      const pose=volcanicObstaclePose(item,time);
      mesh.position.copy(to3(pose.point));
      // Physics and rendered hazard share the same active/warning timeline.
      mesh.visible=pose.active;
      const warning=warnings.find(c=>c.name===item.id+'-warning');
      if(warning)warning.visible=pose.warning;
    }
  }
  function dispose():void {
    if(disposed)return;
    disposed=true;group.parent?.remove(group);
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
    group.traverse(o=>{
      if(o instanceof THREE.Mesh||o instanceof THREE.Points){
        geometries.add(o.geometry);
        const list=Array.isArray(o.material)?o.material:[o.material];
        list.forEach(m=>materials.add(m));
      }
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.clear();
  }
  update(0);
  return {group,update,dispose};
}
