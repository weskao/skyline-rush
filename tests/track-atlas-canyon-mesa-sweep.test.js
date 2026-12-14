import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene,Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createClassicTrackScenery} from '../src/classic-track-scenery.ts';
import {canyonFinishCliffSeatDelta} from '../src/canyon-finish-shelf.ts';
import {canyonMesaAt} from '../src/canyon-mesa-scenery.ts';

test('Canyon finish sweep keeps tall rock inland and the outside view open, using the same rock instances',()=>{
  assert.equal(canyonMesaAt(7500),undefined);
  assert.equal(canyonMesaAt(10240),undefined);
  const scenery=createClassicTrackScenery(new Scene());
  const route=classicRoadRoute('canyon');
  try{
    const [body,trim,accent]=scenery.groups.canyon.children;
    assert.equal(scenery.groups.canyon.children.length,4);
    assert.ok(body.isInstancedMesh&&trim.isInstancedMesh&&accent.isInstancedMesh);
    const a=new Matrix4(),b=new Matrix4(),stock=new Matrix4(),p=new Vector3();
    let cliffs=0, outlets=0, seated=0;
    for(let s=7560;s<=10140;s+=60){
      const asset=canyonMesaAt(s);
      assert.ok(asset);
      if(asset.offset<0) {assert.ok(asset.height>=32);cliffs++;}
      else {assert.ok(asset.height<=13);outlets++;}
      assert.ok(Math.abs(asset.offset)-asset.width/2>23,'rock must remain outside the edge');
      const layers=[body,trim,accent];
      const high=layers.map(()=>new Matrix4());
      // The ring reuses physical slots while advancing, so start this same-station pair fresh.
      scenery.update('canyon',route,s,'low');
      scenery.update('canyon',route,s,'high');
      for(const [i,layer] of layers.entries()) {
        assert.equal(layer.count,24);
        layer.getMatrixAt(2,high[i]);
      }
      scenery.update('canyon',route,s,'low');
      const seat=asset.offset>0?canyonFinishCliffSeatDelta(s,asset.offset,asset.base-2.24):0;
      if(seat<0){
        assert.ok(s>7920&&s<9830&&asset.offset>=31,'seating stays on the authored outside finish shelf');
        seated++;
      }
      const stockMatrices=layers.map(()=>new Matrix4());
      for(const [i,layer] of layers.entries()) {
        assert.equal(layer.count,8);
        layer.getMatrixAt(2,b);
        stockMatrices[i].copy(b);
        a.copy(high[i]);
        const expectedY=route.elevation(s)+(i===0?.5:i===1?.18:.34)*asset.height+asset.base;
        assert.ok(Math.abs(b.elements[13]-expectedY)<.001, 'Low stock floor remains unchanged');
        assert.ok(Math.abs(a.elements[13]-b.elements[13]-seat)<.001, 'only the authored outboard seating lowers the finished rock');
        a.elements[13]=b.elements[13];
        assert.deepEqual(a.elements,b.elements,'road-relative plan, orientation and silhouettes retain their instance transforms');
      }
      scenery.update('canyon',route,s,'high',true,'night');
      for(const [i,layer] of layers.entries()) {
        layer.getMatrixAt(2,stock);
        assert.deepEqual(stock.elements,stockMatrices[i].elements,'manual weather leaves the stock floor');
      }
      a.copy(high[0]);
      p.setFromMatrixPosition(a);
      const [x,z]=route.point(s,asset.offset);
      assert.ok(Math.abs(p.x-x)<.001&&Math.abs(p.z-z)<.001);
    }
    assert.ok(cliffs>=30&&outlets>=6);
    assert.ok(seated>0,'default High exercises the authored cliff contact');
  }finally{scenery.dispose();}
});
