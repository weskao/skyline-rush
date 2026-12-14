import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { sampleRoute, routeLength } from '../src/course-route-frame.ts';

const id='rock-gate-descent',width=graph.edges.find(e=>e.id===id).width/2;
test('Dune descent has broken red sandstone shelves behind a clean scree verge',()=>{
  const terrain=createDuneTerrain();
  try {
    terrain.group.updateMatrixWorld(true);
    const size=192, tiles=new Map(terrain.group.children.map(o=>[`${Math.floor(o.position.x/size)},${Math.floor(o.position.z/size)}`,o]));
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    let high=0,low=0,red=0,verge=0;
    const at=(f,x)=>{
      const p=new THREE.Vector3(...f.point).addScaledVector(new THREE.Vector3(...f.right),x);
      ray.ray.origin.copy(p);ray.ray.origin.y+=220;
      const object=tiles.get(`${Math.floor(p.x/size)},${Math.floor(p.z/size)}`);
      assert.ok(object);
      const hit=ray.intersectObject(object,false)[0];
      return {y:hit.point.y,road:p.y,green:object.geometry.attributes.color.getY(hit.face.a)};
    };
    for(let s=110;s<routeLength(graph,id)-100;s+=26){
      const f=sampleRoute(graph,id,s);
      for(const sign of [-1,1]){
        const near=at(f,sign*(width+5));
        assert.ok(near.y<near.road-.25);
        assert.equal(near.green,1,'track shoulder must not get shelf color');
        const toe=at(f,sign*(width+44));
        if(toe.green<.95&&toe.y<toe.road+18) verge++;
        const face=at(f,sign*(width+82));
        if(face.y>=face.road+25) high++;
        else if(face.y<face.road+19) low++;
        if(face.green<.77) red++;
      }
    }
    assert.ok(high>12 && low>12, `need stepped walls and gaps, got ${high}/${low}`);
    assert.ok(red>14 && verge>14,`need layered faces and a lower colored scree verge, got ${red}/${verge}`);
    assert.equal(new Set(terrain.group.children.map(o=>o.material)).size,1);
    let joins=0;
    for(const [key,tile] of tiles){
      if(!tile.userData.descentScour)continue;
      const [x,z]=key.split(',').map(Number);
      for(const [dx,dz] of [[1,0],[0,1]]){
        const neighbor=tiles.get(`${x+dx},${z+dz}`);
        if(!neighbor)continue;
        const a=tile.geometry.attributes,b=neighbor.geometry.attributes;
        assert.equal(a.position.count,b.position.count);
        assert.equal(a.color.array.byteLength,b.color.array.byteLength);
        const n=Math.sqrt(a.position.count);
        for(let i=0;i<n;i++){
          const ai=dx?i*n+n-1:(n-1)*n+i, bi=dx?i*n:i;
          assert.equal(a.position.getY(ai),b.position.getY(bi));
          assert.equal(a.color.getX(ai),b.color.getX(bi));
          assert.equal(a.color.getY(ai),b.color.getY(bi));
          assert.equal(a.color.getZ(ai),b.color.getZ(bi));
          joins++;
        }
      }
    }
    assert.ok(joins>150,'must inspect real shared vertices through the descent');
  } finally {terrain.dispose();}
});

test('wind flutes carve a bounded, deterministic profile only into the exposed rock, not its base', async()=>{
 const {duneWindFlutes}=await import('../src/courses/dune-tempest-terrain.ts');
 assert.equal(typeof duneWindFlutes,'function');
 const values=[];
 for(let x=-1200;x<1200;x+=17){
  const z=x*.63+480;
  assert.equal(duneWindFlutes(x,z,0),0);
  const d=duneWindFlutes(x,z,1);
  assert.equal(d,duneWindFlutes(x,z,1));
  assert.ok(Number.isFinite(d)&&d>=0&&d<=3.8);
  assert.ok(Math.abs(duneWindFlutes(x,z,.5)*2-d)<1e-9);
  values.push(d);
 }
 assert.ok(values.some(x=>x>.9)&&values.some(x=>x<.05));
});


test('sandstone wall bedding only reaches existing off-road descent tiles and leaves Low on the original mesh',()=>{
  const terrain=createDuneTerrain(),mesh=terrain.group.children[0],mask='duneDescentStrata';
  try {
    const tiles=terrain.group.children,live=tiles.filter(tile=>tile.geometry.getAttribute(mask)?.array.some(value=>value>0));
    const descent=live.filter(tile=>tile.userData.descentScour);
    assert.ok(descent.length>=12&&descent.length<=40,'the existing sandstone descent retains its bounded bedding coverage');
    assert.ok(live.every(tile=>tile.userData.descentScour||tile.userData.dustFrontCut),'masks cannot leak onto unrelated sand');
    assert.equal(tiles.length,205);
    assert.equal(new Set(tiles.map(tile=>tile.material)).size,1);
    assert.equal(new Set(tiles.filter(tile=>!live.includes(tile)).map(tile=>tile.geometry.getAttribute(mask))).size,1,
      'all unaffected tiles share one zero buffer');
    const road=graph.edges.flatMap(edge=>{
      const s=routeLength(graph,edge.id), n=Math.ceil(s/12);
      return Array.from({length:n+1},(_,i)=>sampleRoute(graph,edge.id,i*s/n));
    });
    const seam=new Map();
    for(const tile of tiles){
      const points=tile.geometry.attributes.position,attr=tile.geometry.getAttribute(mask);
      assert.ok(attr.normalized && attr.array instanceof Uint8Array);
      assert.equal(points.count,attr.count);
      for(let i=0;i<attr.count;i++){
        const x=points.getX(i)+tile.position.x,z=points.getZ(i)+tile.position.z,v=attr.array[i];
        const key=x+','+z;
        if(seam.has(key))assert.equal(v,seam.get(key),'world-space at tile seams');
        else seam.set(key,v);
        if(v>0)assert.ok(road.every(({point:[rx,,rz],width})=>Math.hypot(x-rx,z-rz)>width/2+23));
      }
    }
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/fwidth\(duneBeddingPhase\)/);
    assert.match(shader.fragmentShader,/duneFacies.*bed\.y.*tile\./,'strata drift rather than repeat perfectly in y');
    assert.match(shader.fragmentShader,/groove\s*\*\s*seamFade\s*\*\s*duneFracturedBed/,
      'some carved seams die into the rock instead of crossing every wall');

    assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
    assert.equal(mesh.material.transparent,false);assert.equal(mesh.material.depthWrite,true);
    const shot=sampleRoute(graph,id,routeLength(graph,id)*.5), [x,,z]=shot.point;
    terrain.update(x,z,'low',shot);assert.equal(shader.uniforms.atlasDuneDescent.value,0);
    terrain.update(x,z,'medium',shot);const mid=shader.uniforms.atlasDuneDescent.value;assert.ok(mid>0);
    terrain.update(x,z,'high',shot);assert.ok(shader.uniforms.atlasDuneDescent.value>mid);
  }finally{terrain.dispose();}
});


test('descent shader sleeps outside of the sandstone window and activates on the same world route',()=>{
  const terrain=createDuneTerrain();
  try{
    const mat=terrain.group.children[0].material,shader={uniforms:{},
      vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    mat.onBeforeCompile(shader);
    const d=shader.uniforms.atlasDuneDescent, on=sampleRoute(graph,'rock-gate-descent',routeLength(graph,'rock-gate-descent')*.5);
    const off=sampleRoute(graph,'finish-sprint',100);
    terrain.update(off.point[0],off.point[2],'high',off);assert.equal(d.value,0,'no active shader branch near the finish');
    terrain.update(on.point[0],on.point[2],'high',on);assert.ok(d.value>.75);
    terrain.update(off.point[0],off.point[2],'high',off);assert.equal(d.value,0);
  }finally{terrain.dispose();}
});

test('the early windcut escarpment reuses the sandstone mask while nearby sand and Low stay unpainted',()=>{
  const terrain=createDuneTerrain(), tiles=terrain.group.children;
  try{
    const entry=sampleRoute(graph,graph.groundRoute[0],1050),[x,,z]=entry.point;
    const cliffs=tiles.filter(o=>o.userData.dustFrontCut&&!o.userData.descentScour);
    assert.ok(cliffs.length>0);
    const painted=cliffs.filter(o=>o.geometry.getAttribute('duneDescentStrata').array.some(value=>value>0));
    assert.ok(painted.length>=6,'early exposed stone has a rock mask; its sand stays unmarked');
    assert.ok(painted.every(o=>o.geometry.getAttribute('duneDescentStrata').array.some(q=>q===0)));
    const material=tiles[0].material;
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    material.onBeforeCompile(shader);
    terrain.update(x,z,'high',entry);
    assert.ok(shader.uniforms.atlasDuneDescent.value>.55,'warm stone bands are visible on the first curve');
    terrain.update(x,z,'low',entry);
    assert.equal(shader.uniforms.atlasDuneDescent.value,0);
    assert.ok(tiles.every(o=>o.material===material));
  }finally{terrain.dispose();}
});
