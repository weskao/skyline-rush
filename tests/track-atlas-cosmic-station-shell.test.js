import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { createCosmicStationShell } from '../src/cosmic-station-shell.ts';

test('the opening Cosmic station is an opaque, reusable outer shell that leaves flight and vista gaps',()=>{
  const kit=createSceneryKit();
  try{
    const first=kit.terrain('cosmic',3), next=kit.terrain('cosmic',4,true);
    assert.ok(first && next);
    assert.equal(kit.terrain('cosmic',8),null,'leave a clean vista of the planet');
    assert.equal(kit.terrain('cosmic',27,false,true)?.children.length,1);
    assert.equal(first.children.length,1);
    assert.equal(next.children.length,1);
    const a=first.children[0], b=next.children[0];
    assert.equal(a.name,'Cosmic orbital station outer shell');
    assert.ok(a.isInstancedMesh && b.isInstancedMesh);
    assert.equal(a.geometry,b.geometry);
    // Detail tiers share the facade, but Low keeps the unlit legacy material.
    const detailedNext=kit.terrain('cosmic',4,false).children[0];
    const legacyFirst=kit.terrain('cosmic',3,true).children[0];
    assert.equal(a.material,detailedNext.material);
    assert.equal(b.material,legacyFirst.material);
    assert.notEqual(a.material,b.material);
    for(const hull of [a,b]){
      assert.ok(!hull.material.transparent && hull.material.depthWrite && hull.material.vertexColors);
    }
    assert.ok(a.count<=7 && b.count<=5);
    const point=new THREE.Vector3(), delta=new THREE.Vector3(), right=new THREE.Vector3();
    const m=new THREE.Matrix4(), repeated=a.geometry.getAttribute('position');
    const f=Array.from({length:67},(_,i)=>trackFrame('cosmic',354+i*2,true));
    for(let instance=0;instance<a.count;instance++) {
      a.getMatrixAt(instance,m);
      for(let i=0;i<repeated.count;i++){
        point.fromBufferAttribute(repeated,i).applyMatrix4(m);
        let best=Infinity,lateral=0;
        for(const x of f){
          delta.set(point.x-x.point.x,point.y-x.point.y,point.z-x.point.z);
          const along=Math.abs(delta.dot(right.fromArray(x.forward)));
          if(along<best){best=along;lateral=delta.dot(right.fromArray(x.right));}
        }
        assert.ok(lateral<-14,'station enters travel space');
      }
    }
  }finally{kit.dispose();}
});

test('the finite detailed debris-weave approach has a sided frontage and retains its planet gap',()=>{
  const surface=new THREE.MeshStandardMaterial({color:'#fafbff'});
  const early=(from,to,low=false,finite=true)=>createCosmicStationShell(from,to,low,surface,finite)?.children[0];
  const baseline=early(360,480);
  try{
    assert.equal(early(960,1080),undefined);
    assert.equal(early(1200,1320,true,true),undefined);
    assert.equal(early(1200,1320,false,false),undefined);
    const m=new THREE.Matrix4(),v=new THREE.Vector3(),up=new THREE.Vector3(),down=new THREE.Vector3(),right=new THREE.Vector3();
    for(const [from,to,count] of [[1080,1200,4],[1200,1320,7]]) {
      const row=early(from,to);
      assert.ok(row?.isInstancedMesh && row.geometry===baseline.geometry && row.material===baseline.material);
      assert.equal(row.count,count);
      const mesh=new THREE.Mesh(row.geometry,row.material),ray=new THREE.Raycaster();
      for(let i=0;i<row.count;i++){
        row.getMatrixAt(i,m);mesh.matrixWorld.copy(m);
        for(let s=from;s<=to;s+=2){
          const f=trackFrame('cosmic',s,true);
          up.fromArray(f.up);right.fromArray(f.right);
          down.copy(up).negate();
          for(let lane=-14;lane<=14;lane+=2){
            v.set(f.point.x,f.point.y,f.point.z).addScaledVector(right,lane).addScaledVector(up,23);
            ray.set(v,down);ray.far=24;
            assert.equal(ray.intersectObject(mesh).length,0,'frontage stays out of each course lane');
          }
        }
      }
      row.dispose();
    }
  }finally{baseline.dispose();surface.dispose();}
});
