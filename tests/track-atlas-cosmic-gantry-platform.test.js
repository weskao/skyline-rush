import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Mesh, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('the finite detailed 4.248 km exterior maintenance ring has a real outboard platform',()=>{
  const kit=createSceneryKit(), name='Cosmic maintenance ring platform';
  const get=(low=false,finite=true)=>kit.terrain('cosmic',35,low,true,null,true,finite)?.getObjectByName(name);
  try {
    assert.equal(get(true),undefined);
    assert.equal(get(false,false),undefined);
    const installed=get();
    assert.ok(installed?.isInstancedMesh,'ring platform must mount in the 4.248 km chunk');
    assert.equal(installed.count,1);
    assert.equal(installed.userData.batchCount,1);
    assert.ok(installed.material.depthWrite&&!installed.material.transparent);
    const p=installed.geometry.getAttribute('position');
    assert.ok(p.count<=480&&installed.geometry.index.count/3<=240,'keep one small opaque batch');
    const topBands=[
      {from:22,to:36,max:3.4},
      {from:4,to:20,max:4.8},
      {from:-14,to:2,max:6.2},
    ];
    for(const row of topBands) {
      const heights=[];
      for(let i=0;i<p.count;i++){
        const z=p.getZ(i);
        if(p.getX(i)<-16&&z>=row.from&&z<=row.to)heights.push(p.getY(i));
      }
      assert.ok(Math.abs(Math.max(...heights)-row.max)<.001,
        `closed outboard service step ending at ${row.to} m must reach ${row.max} m`);
    }
    const palette=installed.geometry.getAttribute('color');
    let panels=0;
    for(let i=0;i<palette.count;i++){
      if(palette.getX(i)<.65||palette.getZ(i)<.90)continue;
      panels++;
      assert.ok(Math.abs(p.getX(i))>31.8&&p.getY(i)<-2.2&&p.getY(i)>-3.5,
        'the only luminous-looking detail lies on the outside support edge, never on a road-facing marker');
    }
    assert.equal(panels,6*24,'all six existing side panels must read as pale violet metal');
    const origin=trackFrame('cosmic',4248), pt=new Vector3(origin.point.x,origin.point.y,origin.point.z);
    const right=new Vector3(...origin.right), up=new Vector3(...origin.up);
    const m=new Matrix4();installed.getMatrixAt(0,m);
    const deck=new Mesh(installed.geometry,installed.material);deck.matrixWorld.copy(m);
    const ray=new Raycaster(pt.clone().addScaledVector(right,72).addScaledVector(up,12),up.clone().negate(),0,15);
    const top=ray.intersectObject(deck,false)[0];
    assert.ok(top&&Math.abs(top.point.clone().sub(pt).dot(up)-3)<.05,'deck meets the existing gate at its base');
    const v=new Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m).sub(pt);
      assert.ok(v.dot(right)>32,'fixed outer structure must remain well outside the course');
    }
    for(let station=4160;station<=4340;station+=2){
      const road=trackFrame('cosmic',station);
      const across=new Vector3(...road.right), vertical=new Vector3(...road.up);
      for(let lane=-14;lane<=14;lane+=2){
        ray.set(new Vector3(road.point.x,road.point.y,road.point.z).addScaledVector(across,lane).addScaledVector(vertical,22),vertical.clone().negate());
        ray.far=46;
        assert.equal(ray.intersectObject(deck,false).length,0,'entire platform clears the road and flight envelope');
      }
    }
    installed.dispose();
  }finally{kit.dispose();}
});
