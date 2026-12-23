import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene,ShaderLib,Vector3} from 'three';
import {createSkyfallWorld} from '../src/courses/skyfall-world.ts';
import {SKYFALL_COURSE,getSkyfallEdgeLength,sampleSkyfallRoad} from '../src/courses/skyfall-archipelago.ts';
import {atlasPlans} from '../src/track-atlas-placement.ts';

const ROCK='Skyfall playable hanging island meshes', TURF='Skyfall playable island terraces';
const GROVES='Skyfall island terrace groves', TRUNKS='Skyfall terrace tree trunks';
// Mainline 0.9, 1.9, 9.5, 11.0, 15.9 and 16.3 km: long views that had no scenery near the road.
const BARE=[['approach',900],['approach',1900],['b-ground',2358],['midway-two',1359],['descent',1488],['descent',1888]];
const worlds=run=>{
  const all=Object.fromEntries(['low','medium','high'].map(q=>[q,createSkyfallWorld(new Scene(),q)]));
  try{run(all);}finally{Object.values(all).forEach(w=>w.dispose());}
};
const meshes=(world,name)=>world.group.children.flatMap(c=>c.children).filter(m=>m.name===name);
/** Crag and islet instances (never a broad base island or the start terrace) as centre, reach and top. */
function outcrops(world){
  const m=new Matrix4(),p=new Vector3(),found=[];
  for(const turf of meshes(world,TURF)){
    const rock=turf.parent.children.find(o=>o.name===ROCK);
    for(let i=turf.userData.baseIslandCount;i<(turf.userData.startTerraceIndex??turf.count-turf.userData.flightIslandCount);i++){
      turf.getMatrixAt(i,m);
      const centre=new Vector3().setFromMatrixPosition(m);
      let reach=0;
      for(const layer of [rock,turf]){
        layer.getMatrixAt(i,m);
        const v=layer.geometry.getAttribute('position');
        for(let j=0;j<v.count;j++){p.fromBufferAttribute(v,j).applyMatrix4(m);reach=Math.max(reach,Math.hypot(p.x-centre.x,p.z-centre.z));}
      }
      found.push({chunk:turf.parent.name,i,centre,reach,islet:i>=turf.count-(turf.userData.flightIslandCount+turf.userData.isletCount)});
    }
  }
  return found;
}

test('the bare Skyfall stretches show hanging islets on both sides ahead of the car',()=>worlds(all=>{
  for(const [edgeId,localS] of BARE){
    const f=sampleSkyfallRoad(edgeId,localS),shown={};
    for(const [quality,world] of Object.entries(all)){
      world.setFocus([{edgeId,localS}]);
      const near=outcrops(world).map(({centre})=>{
        const d=centre.clone().sub(new Vector3(f.point.x,f.point.y,f.point.z));
        return {ahead:d.dot(new Vector3(...f.forward)),side:d.dot(new Vector3(...f.right)),key:centre.toArray().map(n=>n.toFixed(2)).join()};
      }).filter(({ahead,side})=>ahead>50&&ahead<430&&Math.abs(side)<130);
      if(quality==='low'){assert.equal(near.length,0);continue;}
      for(const sign of [-1,1])assert.ok(near.filter(({side})=>side*sign>25).length>=2,`${quality} ${edgeId} ${localS} has scenery on side ${sign}`);
      shown[quality]=near.map(o=>o.key);
    }
    assert.deepEqual(shown.high,shown.medium,'tiers share placements');
  }
}));

test('hanging islets clear every road, flight line, finish runway and station landmark',()=>worlds(({high})=>{
  const routes=SKYFALL_COURSE.edges.flatMap(({id})=>{
    const length=getSkyfallEdgeLength(id);
    return Array.from({length:Math.ceil(length/8)+1},(_,i)=>sampleSkyfallRoad(id,Math.min(i*8,length)));
  });
  const end=sampleSkyfallRoad('descent',getSkyfallEdgeLength('descent'));
  for(let s=8;s<=840;s+=8)routes.push({width:end.width+16,
    point:{x:end.point.x+end.forward[0]*s,y:end.point.y,z:end.point.z+end.forward[2]*s}});
  const stations=atlasPlans('skyfall-archipelago').flat(), seen=new Set();
  for(const [edgeId,localS] of [['approach',1300],['a-ground',60],['midway-two',60],['midway-two',1500],['descent',1500]]){
    high.setFocus([{edgeId,localS}]);
    for(const {chunk,i,centre,reach,islet} of outcrops(high)){
      if(!islet)continue;
      seen.add(chunk+i);
      const gap=Math.min(...routes.map(r=>Math.hypot(r.point.x-centre.x,r.point.z-centre.z)-r.width/2));
      assert.ok(gap>reach+10,`${chunk} islet ${i} is ${(gap-reach).toFixed(1)} m from a road or flight line`);
      const landmark=Math.min(...stations.map(s=>Math.hypot(s.x-centre.x,s.z-centre.z)));
      assert.ok(landmark>reach+12,`${chunk} islet ${i} covers a station landmark`);
    }
  }
  assert.ok(seen.size>=30,`${seen.size} islets`);
}));

test('crag and islet tops are planted from the existing tree pools, on Medium and High only',()=>worlds(all=>{
  const m=new Matrix4(),p=new Vector3();
  for(const [quality,world] of Object.entries(all)){
    world.setFocus([{edgeId:'midway-two',localS:1500}]);
    const tops=outcrops(world), groves=meshes(world,GROVES), trunks=meshes(world,TRUNKS);
    if(quality==='low'){
      assert.equal(tops.length,0);
      assert.ok(groves.every(g=>!g.instanceColor&&g.count===g.parent.children.find(o=>o.name===ROCK).count*3));
      continue;
    }
    assert.equal(new Set(groves.map(g=>g.geometry)).size,1);
    const sizes=new Set(),tints=new Set(), perBase=quality==='medium'?6:10;
    for(const pool of trunks){
      const own=tops.filter(o=>o.chunk===pool.parent.name), turf=pool.parent.children.find(o=>o.name===TURF);
      const planted=turf.userData.baseIslandCount*perBase, each=(pool.count-planted)/Math.max(1,own.length);
      if(!own.length){assert.equal(pool.count,planted);continue;}
      assert.ok(Number.isInteger(each)&&each>=2,`${quality} ${pool.parent.name} has a bare top`);
      own.forEach(({centre,reach},k)=>{for(let i=planted+k*each;i<planted+(k+1)*each;i++){
        pool.getMatrixAt(i,m);
        const at=new Vector3().setFromMatrixPosition(m), tall=m.elements[5];
        assert.ok(Math.hypot(at.x-centre.x,at.z-centre.z)<reach*.7,'rooted inside its own top');
        assert.ok(at.y-tall/2<centre.y+.05&&at.y-tall/2>centre.y-1,'rooted in the turf');
        sizes.add(tall.toFixed(2));
      }});
    }
    for(const g of groves)for(let i=0;i<g.count;i++)tints.add([0,1,2].map(c=>g.instanceColor.array[i*3+c].toFixed(3)).join());
    assert.ok(sizes.size>8&&tints.size>8,'neighbours differ in height and leaf tone');
    // Trees on the base islands stand 22 m or more below the road; the ones planted here reach its height.
    for(const g of groves)for(let i=g.parent.children.find(o=>o.name===TURF).userData.baseIslandCount*perBase;i<g.count;i++){
      g.getMatrixAt(i,m);p.setFromMatrixPosition(m);
      const gap=Math.min(...SKYFALL_COURSE.edges.flatMap(({id})=>{
        const length=getSkyfallEdgeLength(id);
        return Array.from({length:Math.ceil(length/20)+1},(_,k)=>sampleSkyfallRoad(id,Math.min(k*20,length)))
          .map(r=>Math.hypot(r.point.x-p.x,r.point.z-p.z)-r.width/2);
      }));
      assert.ok(gap>10,`${g.parent.name} canopy ${i} is ${gap.toFixed(1)} m from a road`);
    }
  }
}));

test('island tops have a still, filtered tone variation on the existing opaque turf at Medium and High',()=>worlds(all=>{
  for(const [quality,world] of Object.entries(all)){
    const turf=meshes(world,TURF)[0].material;
    if(quality==='low'){assert.doesNotMatch(turf.customProgramCacheKey(),/skyfall-turf-tone/);continue;}
    assert.match(turf.customProgramCacheKey(),/skyfall-turf-tone/);
    assert.equal(turf.map,null);assert.equal(turf.transparent,false);
    const s={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    turf.onBeforeCompile(s);
    assert.deepEqual(s.uniforms,{},'no clock and no texture');
    assert.match(s.vertexShader,/instanceMatrix \*/);
    assert.match(s.fragmentShader,/fwidth\(vSkyfallTurf/);
    assert.doesNotMatch(s.fragmentShader,/totalEmissiveRadiance\s*[+*/]=|diffuseColor\.a\s*[+*/]=/);
  }
}));
