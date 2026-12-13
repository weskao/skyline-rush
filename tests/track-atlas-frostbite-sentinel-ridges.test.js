import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { frostbiteFrame } from '../src/courses/frostbite-race.ts';

test('opening ice sentinels batch into three grounded opaque ridges outside the drivable road', () => {
  const scene=new THREE.Scene(), race=createFrostbiteRaceScene(scene);
  try {
    const handles=['crystal-sentinel-outpost','crystal-sentinels','crystal-sentinel-upper'];
    race.update(980);
    scene.updateMatrixWorld(true);
    const groups=handles.map(label=>race.group.getObjectByName(label));
    assert.ok(groups.every(g=>g&&g.children.length===1));
    const [a,b,c]=groups.map(g=>g.children[0]);
    assert.equal(a.material,b.material);
    assert.equal(b.material,c.material);
    const ground=[];race.group.traverse(o=>{if(o.name==='canyon-terrain')ground.push(o);});
    for (const [index,m] of [a,b,c].entries()) {
      race.update([565,1150,2490][index]);
      scene.updateMatrixWorld(true);
      const p=m.geometry.getAttribute('position');
      assert.ok(m.material.vertexColors && m.material.depthWrite && !m.material.transparent);
      assert.equal(p.count,m.geometry.getAttribute('color').count);
      assert.ok(p.count>=60 && p.count<=250);
      for(let i=0;i<p.count;i+=20)for(let k=0;k<5;k++){
        const foot=new THREE.Vector3().fromBufferAttribute(p,i+k).applyMatrix4(m.matrixWorld);
        const ray=new THREE.Raycaster(foot.clone().add(new THREE.Vector3(0,30,0)),new THREE.Vector3(0,-1,0),0,100);
        const contact=ray.intersectObjects(ground,false)[0];
        assert.ok(contact && contact.point.y>foot.y-.015, `ice foot ${index}:${i+k} sits in drawn snow (offset ${contact ? contact.point.y-foot.y : 'not found'})`);
      }
    }
    const absolute=[a,b,c].map(m=>new THREE.Mesh(m.geometry,m.material));
    let active=0;
    for(let s=350;s<3000;s+=6){
      const f=frostbiteFrame(s), p=new THREE.Vector3(f.point.x,f.point.y,f.point.z), right=new THREE.Vector3(...f.right);
      const y=new THREE.Vector3(0,-1,0);
      for(const offset of [-11,-8,0,8,11]){
        const local=p.clone().addScaledVector(right,offset);
        local.y+=28;
        const ray=new THREE.Raycaster(local,y,0,50);
        assert.equal(ray.intersectObjects(absolute,false).length,0,`${s}m lane ${offset}`);
        active++;
      }
    }
    assert.ok(active>2000);
    race.update(8500);
    assert.ok(groups.every(g=>!g.visible));
  } finally { race.dispose(); }
});
