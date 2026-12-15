import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { makeWorldTourHero, placeWorldTourLandmarks } from '../src/world-tour-landmark-placement.js';
import { updateWorldTourHeroVisibility } from '../src/world-tour-landmarks.js';

const office = () => makeWorldTourHero('taipei', {
  kind:'office',at:1600,side:-1,offset:128,scale:1.7,yaw:-1.1,
}, true, {});
const isArcadeFront = (x,y,z,nz) => nz>.999 && Math.abs(z-3.58)<.005
  && Math.abs(x)>=13.49 && Math.abs(x)<=46.51 && y>=.884 && y<=5.036;

test('office arcade wash owns exactly eight front panels in one of five existing opaque draws and keeps the flag shader', () => {
  const hero=office();
  assert.equal(hero.children.length,5);
  const batches=hero.children.map(m=>{
    const {index,attributes:{position:p,normal:n}}=m.geometry;
    const bays=new Set();
    let count=0;
    for(let j=0;j<index.count;j+=3){
      const verts=[j,j+1,j+2].map(k=>index.getX(k));
      const candidates=verts.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getZ(i)]);
      const vertices=candidates.filter(v=>isArcadeFront(...v)).length;
      assert.ok(vertices===0||vertices===3,'front mask cannot bleed into other triangles');
      if(vertices===3){
        count++;
        bays.add(Math.round(candidates.reduce((sum,v)=>sum+v[0],0)/15)*5);
      }
    }
    return {m,count,bays:[...bays].sort((a,b)=>a-b)};
  }).filter(x=>x.count);
  assert.equal(batches.length,1);
  const [{m,count,bays}]=batches;
  assert.equal(count,16);
  assert.deepEqual(bays,[-45,-35,-25,-15,15,25,35,45]);
  const painted=hero.children.filter(x=>x.material.customProgramCacheKey().includes('taipei-office-arcade'));
  assert.equal(painted.length,1);
  assert.ok(painted[0]===m,'paint must reuse the panel material');
  assert.ok(m.material.depthWrite&&!m.material.transparent);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <emissivemap_fragment>'};
  m.material.onBeforeCompile(shader,null);
  assert.strictEqual(shader.uniforms.taipeiOfficeArcade,hero.userData.officeArcadeStrength);
  assert.strictEqual(shader.uniforms.officeFlagTime,hero.userData.officeFlagTime);
  assert.match(shader.vertexShader,/normal\.z > \.999/);
  assert.match(shader.vertexShader,/abs\(position\.z - 3\.58\)/);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance \+= taipeiOfficeArcade/);
});

test('only finite detailed races switch on the static arcade wash, independently of flag motion', () => {
  const group=new Group(), hero=office(), pose=()=>{};
  group.add(hero);
  assert.equal(hero.userData.officeArcadeStrength?.value,0);
  placeWorldTourLandmarks(group,'taipei',pose,1350,true);
  updateWorldTourHeroVisibility(group,1350,72,false,false,false);
  assert.equal(hero.userData.officeArcadeStrength.value,1);
  assert.equal(hero.userData.officeFlagTime.value,72);
  updateWorldTourHeroVisibility(group,1350,72,true,false,false);
  assert.equal(hero.userData.officeArcadeStrength.value,1);
  assert.equal(hero.userData.officeFlagTime.value,0);
  placeWorldTourLandmarks(group,'taipei',pose,1350,false);
  assert.equal(hero.userData.officeArcadeStrength.value,0);
});

test('the office arch geometry lives with the arcade module and stays indexed for the limestone batch', async () => {
  const { officeArch } = await import('../src/taipei-office-arcade.ts');
  const { readFileSync } = await import('node:fs');
  assert.ok(officeArch.index, 'indexed like the other limestone primitives');
  assert.equal(officeArch.groups.length, 0);
  officeArch.computeBoundingBox();
  const { min, max } = officeArch.boundingBox;
  assert.deepEqual([min.x, max.x, min.y, max.y, min.z, max.z].map(v => Math.round(v * 1000) / 1000), [-1, 1, 0, 1, -.5, .5]);
  assert.doesNotMatch(readFileSync(new URL('../src/world-tour-landmarks.js', import.meta.url), 'utf8'), /const officeArch\b/);
});
