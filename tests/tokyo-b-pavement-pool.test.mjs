import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Texture} from 'three';
import test from 'node:test';
import {createCoastRoadMaterial} from '../src/coast-road-material.ts';
import {TOKYO_B_LAMPS,tokyoBPoolAtUV,usesTokyoBPool} from '../src/tokyo-b-pavement-pool.ts';
import {createTokyoShortcutRoad,tokyoShortcutMeshes} from '../src/tokyo-shortcut-road.ts';
import {TOKYO_SHORTCUTS, tokyoShortcutFrame} from '../src/tokyo-shortcuts.ts';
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

/** The drawn deck as the wet shader reads it: road UV at a station and a side offset, from the asphalt quad under it. */
function deck(mesh) {
  const {index,groups,attributes:{uv}}=mesh.geometry;
  assert.equal(groups[0].count,144*6);
  return (segment,offset)=>{
    const i=Math.min(143,Math.floor(segment)),first=index.getX(i*6),x=(offset+4.32)/8.64,y=segment-i;
    const mix=get=>(get(first)*(1-x)+get(first+1)*x)*(1-y)+(get(first+2)*(1-x)+get(first+3)*x)*y;
    return [mix(j=>uv.getX(j)),mix(j=>uv.getY(j))];
  };
}
/** Every drawn lamp of B: its segment and side. */
function lamps() {
  const {vertices,colors}=tokyoShortcutMeshes()[1],branch=TOKYO_SHORTCUTS[1],found=[];
  const frames=Array.from({length:1441},(_,i)=>({segment:i/10,...tokyoShortcutFrame(branch,branch.from+(branch.to-branch.from)*i/1440)}));
  for(let i=0;i<vertices.length;i+=12){
    if(colors[i]!==1||colors[i+1]!==.67||colors[i+2]!==.32)continue;
    const x=(vertices[i]+vertices[i+9])/2,z=(vertices[i+2]+vertices[i+11])/2;
    const near=frames.reduce((best,f)=>Math.hypot(f.point.x-x,f.point.z-z)<Math.hypot(best.point.x-x,best.point.z-z)?f:best);
    found.push({segment:near.segment,side:Math.sign((x-near.point.x)*near.right[0]+(z-near.point.z)*near.right[2])});
  }
  return found;
}

test('every lamp on B lights the wet deck beside it; the racing lane, the gaps between lamps, A and the main road stay unlit', () => {
  const pavement=new MeshStandardMaterial(),road=createTokyoShortcutRoad(pavement);
  try {
    const [a,b]=road.group.children,uv=deck(b),found=lamps();
    const {first,last,every}=TOKYO_B_LAMPS;
    assert.equal(found.length,2*((last-first)/every+1),'the shader covers the lamps the viaduct draws');
    const dark=found.filter(({segment,side})=>!(tokyoBPoolAtUV(...uv(segment,3.2*side),.8)>.65));
    assert.equal(dark.length,0,`${dark.length} of ${found.length} parapet lamps throw no light on the wet deck`);
    for(const {segment,side} of found){
      for(const wetness of [0,.025,.05])assert.equal(tokyoBPoolAtUV(...uv(segment,3.2*side),wetness),0,'dry deck');
      assert.equal(tokyoBPoolAtUV(...uv(segment,0),.8),0,'never tint the racing centre');
    }
    for(let segment=0;segment<144;segment+=.1){
      if(found.some(lamp=>Math.abs(lamp.segment-segment)<1.35))continue;
      for(const side of [-1,1])assert.equal(tokyoBPoolAtUV(...uv(segment,3.2*side),.8),0,`light without a lamp at segment ${segment.toFixed(1)}`);
    }
    const {index,groups,attributes}=a.geometry;
    for(let i=0;i<groups[0].count;i++)assert.equal(tokyoBPoolAtUV(attributes.uv.getX(index.getX(i)),attributes.uv.getY(index.getX(i)),.8),0,'A deck');
    for(let side=0;side<=1;side+=.05)for(let y=-200;y<=500;y+=.5)assert.equal(tokyoBPoolAtUV(side,y,.8),0,'main road');
  } finally { road.dispose(); pavement.dispose(); }
});

test('B parapet lamps are drawn brighter than any lit surface around them', () => {
  const pavement=new MeshStandardMaterial(),road=createTokyoShortcutRoad(pavement);
  try {
    const authored=tokyoShortcutMeshes()[1].colors,drawn=road.group.children[1].geometry.attributes.color.array;
    let lit=0;
    for(let i=0;i<authored.length;i+=3){
      const isLamp=authored[i]===1&&authored[i+1]===.67&&authored[i+2]===.32;
      if(!isLamp){assert.deepEqual([...drawn.slice(i,i+3)],[...Float32Array.from(authored.slice(i,i+3))]);continue;}
      lit++;
      assert.ok(drawn[i]>=2,`lamp red ${drawn[i]} is no brighter than white paint`);
      assert.ok(drawn[i]>drawn[i+1]&&drawn[i+1]>drawn[i+2],'the lamp stays warm');
    }
    assert.ok(lit>200);
  } finally { road.dispose(); pavement.dispose(); }
});
