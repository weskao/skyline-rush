import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from 'three';
import {createCircuitScene} from '../src/circuit-scene.ts';
import {CIRCUIT_LENGTH} from '../src/circuit-track.ts';

test('Harbor wet rock feet on both shores in higher tiers and reuses the same color buffer', () => {
  const scene=new Scene(), circuit=createCircuitScene(scene);
  try {
    circuit.update(963,'low');
    const rock=scene.getObjectByName('Harbor rocky waterfront rocks');
    const g=rock.geometry,p=g.attributes.position,c=g.attributes.color;
    const stock=c.array.slice(), xyz=p.array.slice(), lowVersion=c.version;
    const firstArc=g.drawRange.count/2; // Low submits the two shores alone; the verges follow them in the buffer.
    assert.equal(g.index,null);
    assert.equal(firstArc,1440);
    circuit.update(963,'high');
    assert.strictEqual(g.attributes.color,c);
    assert.equal(c.version,lowVersion+1,'one existing color buffer refresh on a tier transition');
    assert.deepEqual(p.array,xyz);
    const changed=[0,0],cool=[0,0];
    for(let i=0;i<p.count;i++){
      const k=i*3;
      const [r,green,b]=[c.array[k]-stock[k],c.array[k+1]-stock[k+1],c.array[k+2]-stock[k+2]];
      if(!(r||green||b))continue;
      const arc=i<firstArc?0:1;
      changed[arc]++;
      assert.ok(p.getY(i)<.42,'dry upper rock must not change');
      if(r<green&&r<b)cool[arc]++;
    }
    assert.deepEqual(changed,[960,960],'only the two derived lower rock bands are tinted');
    assert.ok(cool.every(n=>n>=100),'both natural wet feet retain cool shaded edges');
    const detailed=c.array.slice(), version=c.version;
    circuit.update(1003,'medium',2,true);
    circuit.update(CIRCUIT_LENGTH+963,'high',29,false);
    assert.strictEqual(g.attributes.color,c);
    assert.equal(c.version,version,'no refresh during a lap, comparable tiers or Reduced');
    assert.deepEqual(c.array,detailed);
    circuit.update(963,'low');
    assert.deepEqual(c.array,stock);
    assert.equal(c.version,version+1);
    circuit.update(963,'high');
    assert.deepEqual(c.array,detailed);
    assert.equal(c.version,version+2);
  }finally{circuit.dispose();}
});
