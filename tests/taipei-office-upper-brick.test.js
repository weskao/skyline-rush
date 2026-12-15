import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, ShaderLib} from 'three';
import {makeWorldTourHero, placeWorldTourLandmarks} from '../src/world-tour-landmark-placement.js';
import {updateWorldTourHeroVisibility} from '../src/world-tour-landmarks.js';

test('Taipei office shades exactly the existing upper front brick batch and chains the roof flag',()=>{
  const hero=makeWorldTourHero('taipei',{kind:'office',at:1600,side:-1,offset:128,scale:1.7,yaw:-1.1},true,{});
  assert.equal(hero.children.length,5);
  const owned=hero.children.filter(m=>m.material.customProgramCacheKey().includes('taipei-office-upper-brick'));
  assert.equal(owned.length,1);
  const [m]=owned;
  assert.equal(m.material.color.getHexString(),'aa503b');
  assert.ok(m.material.depthWrite&&!m.material.transparent);
  assert.equal(m.material.map,null);
  const {index,attributes:{position:p,normal:n}}=m.geometry;
  const valid=i=>n.getZ(i)>.999&&Math.abs(p.getX(i))>=43
    &&p.getY(i)>=7.59&&p.getY(i)<=36.01&&(Math.abs(p.getZ(i)-10.5)<.005||Math.abs(p.getZ(i)-12)<.005);
  const starts=[];
  for(let j=0;j<index.count;j+=3){
    const count=[index.getX(j),index.getX(j+1),index.getX(j+2)].filter(valid).length;
    assert.ok(count===0||count===3);
    if(count===3)starts.push(j);
  }
  assert.deepEqual(starts,[24,27,60,63,96,99]);
  assert.match(m.material.customProgramCacheKey(),/taipei-office-cloth-v1/);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  m.material.onBeforeCompile(shader,null);
  assert.equal(shader.uniforms.officeFlagTime,hero.userData.officeFlagTime);
  assert.equal(shader.uniforms.taipeiOfficeBrick,hero.userData.officeBrickStrength);
  assert.match(shader.fragmentShader,/fwidth\(officeBrickCourse\)/);
  assert.match(shader.fragmentShader,/officeUpper\.y > 8\.2/);
  const group=new Group();group.add(hero);
  assert.equal(hero.userData.officeBrickStrength.value,0);
  placeWorldTourLandmarks(group,'taipei',()=>{},1350,true);
  assert.equal(hero.userData.officeBrickStrength.value,1);
  updateWorldTourHeroVisibility(group,1350,72,true,false,false);
  assert.equal(hero.userData.officeFlagTime.value,0);
  assert.equal(hero.userData.officeBrickStrength.value,1);
  placeWorldTourLandmarks(group,'taipei',()=>{},1350,false);
  assert.equal(hero.userData.officeBrickStrength.value,0);
});
