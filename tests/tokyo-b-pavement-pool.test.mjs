import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Texture} from 'three';
import test from 'node:test';
import {createCoastRoadMaterial} from '../src/coast-road-material.ts';
import {tokyoBPoolPairs,tokyoBPoolAtUV,usesTokyoBPool} from '../src/tokyo-b-pavement-pool.ts';
import {tokyoShortcutMeshes} from '../src/tokyo-shortcut-road.ts';
import {TOKYO_SHORTCUTS, tokyoShortcutFrame} from '../src/tokyo-shortcuts.ts';
import {profileRoad} from '../src/track-profile-road.ts';
test('only the dry-safe Tokyo B wet material opts into shared pavement reflection', () => {
  const start='neon-asphalt', expected=[false,false,false,true], keys=['neon-asphalt:high','neon-asphalt:high:ground','neon-asphalt:medium:helix','neon-asphalt:high:tour'];
  assert.deepEqual(keys.map(key=>usesTokyoBPool(start,key)),expected);
  assert.equal(usesTokyoBPool('coast-asphalt','coast-asphalt:high:tour'),false);
  assert.equal(usesTokyoBPool(start,'neon-asphalt:low:tour'),false);
  const part=readFileSync(new URL('../src/coast-assets.ts',import.meta.url),'utf8');
  assert.match(part,/tokyoBPool: usesTokyoBPool\(id, key\)/);
  const explicitStock=createCoastRoadMaterial({baseColor:new Texture(),normal:new Texture(),packed:new Texture()},1,{tokyoBPool:false});
  const stock=createCoastRoadMaterial({baseColor:new Texture(),normal:new Texture(),packed:new Texture()});
  const next=createCoastRoadMaterial({baseColor:new Texture(),normal:new Texture(),packed:new Texture()},1,{tokyoBPool:true});
  const build=m=>{
   const s={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <opaque_fragment>'};
   m.material.onBeforeCompile(s);
   return s;
  };
  const ss=build(stock),ns=build(next);
  assert.deepEqual(ss,build(explicitStock),'the default and explicit stock shader have identical source and uniform defaults');
  const oldUltra=createCoastRoadMaterial({baseColor:new Texture(),normal:new Texture(),packed:new Texture()},1,{detail:true,tokyoBPool:false});
  const unaffectedUltra=createCoastRoadMaterial({baseColor:new Texture(),normal:new Texture(),packed:new Texture()},1,{detail:true});
  assert.deepEqual(build(oldUltra), build(unaffectedUltra));
  assert.doesNotMatch(ss.fragmentShader,/tokyoBDeck/);
  assert.match(ns.fragmentShader,/if \(wetness > \.05 && tokyoBDeckUv\.x < -2\./);
  assert.match(ns.fragmentShader,/outgoingLight \+=.+tokyoBDeckWarm/);
  assert.match(ns.fragmentShader,/mirrorLight.*reflectStrength/);
  assert.match(ns.vertexShader,/tokyoBDeckUv = uv/);
  assert.notEqual(stock.material.customProgramCacheKey(),next.material.customProgramCacheKey());
  assert.equal(stock.material.customProgramCacheKey(),'coast-road-wet-v2');
  assert.deepEqual(Object.keys(ss.uniforms),Object.keys(ns.uniforms));
  assert.equal(next.material.vertexColors,false);assert.equal(stock.material.vertexColors,false);
  assert.equal(next.material.roughness,stock.material.roughness);
  stock.dispose();next.dispose();explicitStock.dispose();oldUltra.dispose();unaffectedUltra.dispose();
});

test('finite warm pools sit under existing B lamps, never on dry pavement, A or the main line', () => {
  const [a,b]=tokyoShortcutMeshes();
  const bx=tokyoBPoolPairs().map(p=>p.x), bz=tokyoBPoolPairs().map(p=>p.z);
  for(let i=0;i<a.indices.length;i+=3){
   const v=a.indices.slice(i,i+3),x=v.map(j=>a.vertices[j*3]),z=v.map(j=>a.vertices[j*3+2]);
   assert.ok(Math.max(...x)<Math.min(...bx)-6||Math.min(...x)>Math.max(...bx)+6||
     Math.max(...z)<Math.min(...bz)-6||Math.min(...z)>Math.max(...bz)+6,'entire A triangle disjoint from B finite shader gate');
  }
  assert.equal(tokyoBPoolPairs(),tokyoBPoolPairs(),'immutable one-time lamp cache');
  const branch=TOKYO_SHORTCUTS[1], main=profileRoad('tokyo');
  const uv=(x,z)=>[x/24,-z/24];
  let constructive=0;
  for(const p of tokyoBPoolPairs()){
   const fr=tokyoShortcutFrame(branch,p.s);
   const out=[fr.point.x + fr.right[0]*5.17,fr.point.z+fr.right[2]*5.17];
   // Witness one exact authored fixture near each mask; same lamp color and physical side.
   let nearest=Infinity;
   for(let i=0;i<b.vertices.length/3;i++){
    if(b.colors[i*3]===1&&b.colors[i*3+1]===.67&&b.colors[i*3+2]===.32)
      nearest=Math.min(nearest,Math.hypot(b.vertices[i*3]-out[0],b.vertices[i*3+2]-out[1]));
   }
   assert.ok(nearest<.30,'pool ungrounded from actual B fixture');
   assert.ok(main.offset(fr.point.x,fr.point.z,31)>20);
   for(const side of [-1,1]){
    const q=uv(fr.point.x+fr.right[0]*3.6*side,fr.point.z+fr.right[2]*3.6*side);
    assert.ok(tokyoBPoolAtUV(...q,.8)>.65);
    for(const wetness of [0,.025,.05])assert.equal(tokyoBPoolAtUV(...q,wetness),0);
    constructive++;
   }
   assert.equal(tokyoBPoolAtUV(...uv(fr.point.x,fr.point.z),.8),0,'never tint racing center lane');
  }
  for(let i=0;i<a.vertices.length;i+=3)assert.equal(tokyoBPoolAtUV(...uv(a.vertices[i],a.vertices[i+2]),.8),0,'A absolute-UV footprint');
  for(let side=0;side<=1;side+=.05)for(let y=-200;y<=130;y+=.5)assert.equal(tokyoBPoolAtUV(side,y,.8),0,'mainline normalized UV');
  for(let s=7210;s<=8080;s+=2){
   if(s>=7744&&s<=7822)continue;
   const q=tokyoShortcutFrame(branch,s);
   for(const side of [-1,1])assert.equal(tokyoBPoolAtUV(...uv(q.point.x+q.right[0]*3.6*side,q.point.z+q.right[2]*3.6*side),.8),0,'beyond exact B scope '+s);
  }
});
