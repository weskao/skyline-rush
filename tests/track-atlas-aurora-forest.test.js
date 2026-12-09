import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('Aurora firs retain their authored world station and shape after ring recycling and quality changes',()=>{
  const route=classicRoadRoute('aurora'), a=createClassicTrackScenery(new Scene()), b=createClassicTrackScenery(new Scene());
  const stations=[2400,2460,2520,2580,2640,2700];
  const read=(kit,s)=>{
    const [x,z]=route.point(s), [x1,z1]=route.point(s,1);
    const length=Math.hypot(x1-x,z1-z), m=new Matrix4(), p=new Vector3();
    const layers=kit.groups.aurora.children;
    assert.equal(layers.length,4,'all variants reuse the four existing instance draws');
    return layers.slice(0,3).map(mesh=>{
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);
        p.setFromMatrixPosition(m);
        if(Math.abs(((p.x-x)*(z1-z)-(p.z-z)*(x1-x))/length)<.025)return [...m.elements];
      }
      throw Error('no streamed fir at '+s);
    });
  };
  try{
    a.update('aurora',route,2406,'high');
    b.update('aurora',route,2346,'medium');
    b.update('aurora',route,2406,'medium');
    const exact=stations.map(s=>read(a,s));
    assert.deepEqual(stations.map(s=>read(b,s)),exact,'quality and window rebase cannot move a fixed tree');
    b.update('aurora',route,2406,'low');
    assert.deepEqual(stations.slice(0,5).map(s=>read(b,s)),exact.slice(0,5));
    const heights=exact.map(row=>new Vector3().setFromMatrixScale(new Matrix4().fromArray(row[0])).y);
    assert.ok(Math.max(...heights)-Math.min(...heights)>5,'show grouped young firs and taller trunks');
    for(const row of exact)assert.deepEqual(row[0],row[2],'snow crown follows the same transform');
  }finally{a.dispose();b.dispose();}
});
