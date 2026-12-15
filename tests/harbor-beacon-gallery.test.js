import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from 'three';
import {createCircuitScene} from '../src/circuit-scene.ts';

test('detailed Harbor beacon reuses the roof draw for a static lantern gallery and restores stock Low', () => {
  const scene = new Scene();
  const circuit = createCircuitScene(scene);
  try {
    const [beacon] = circuit.landmarks();
    const [shaft, crown] = beacon.children;
    const stockRoof = crown.geometry, roofMaterial = crown.material, shaftGeometry = shaft.geometry;
    assert.equal(roofMaterial.vertexColors,false);
    assert.equal(stockRoof.index.count,72);
    circuit.update(1995,'high',20,false);
    assert.ok(crown.geometry.index.count>stockRoof.index.count,'the detailed crown includes the reference maintenance gallery');
    const detailed = crown.geometry;
    assert.equal(beacon.children.length,2,'the gallery adds no mesh submission');
    assert.equal(crown.material,roofMaterial);
    assert.equal(shaft.geometry,shaftGeometry);
    assert.equal(roofMaterial.vertexColors,true);
    assert.equal(detailed.groups.length,0);
    assert.deepEqual(detailed.index.array.slice(0,stockRoof.index.count),stockRoof.index.array);
    for(const name of ['position','normal','uv']){
      const original=stockRoof.attributes[name].array;
      assert.deepEqual(detailed.attributes[name].array.slice(0,original.length),original);
    }
    const first = stockRoof.attributes.position.count;
    assert.ok(detailed.attributes.color.array.slice(0,first*3).every(v=>v===1),'roof keeps the exact base tint');
    assert.ok(detailed.attributes.color.array.slice(first*3).every(v=>v>0&&v<.8),'gallery is non-emissive graphite');
    for(let i=first;i<detailed.attributes.position.count;i++){
      const p=detailed.attributes.position, y=p.getY(i)+crown.position.y;
      assert.ok(y>27.3&&y<28.7&&Math.hypot(p.getX(i),p.getZ(i))<=3.251,'gallery stays below the roof eave');
    }
    circuit.update(3995,'medium',40,true);
    assert.equal(crown.geometry,detailed,'reduced motion and laps reuse the same static geometry');
    circuit.update(4019,'low',60,false);
    assert.equal(crown.geometry,stockRoof);
    assert.equal(roofMaterial.vertexColors,false);
    circuit.update(5995,'high',70,false);
    assert.equal(crown.geometry,detailed,'tier return reuses the detailed geometry');
    let detailDisposals=0, stockDisposals=0;
    detailed.addEventListener('dispose',()=>detailDisposals++);
    stockRoof.addEventListener('dispose',()=>stockDisposals++);
    circuit.dispose();
    circuit.dispose();
    assert.equal(detailDisposals,1);assert.equal(stockDisposals,1);
  } finally {circuit.dispose();}
});
