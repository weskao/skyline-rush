import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from 'three';
import {createCircuitScene} from '../src/circuit-scene.ts';
import {CIRCUIT_LENGTH,CIRCUIT_RADIUS} from '../src/circuit-track.ts';

const SHORE=2880; // The two rocky shores alone: 48 lumps of 20 faces.
const submitted=({drawRange,attributes})=>Math.min(drawRange.count,attributes.position.count);

test('Harbor dresses both verges with scrub and boulders in the shore rocks\' own draw',()=>{
  const scene=new Scene(), circuit=createCircuitScene(scene);
  try{
    circuit.update(19,'low');
    const meshes=()=>{let n=0;scene.traverse(o=>n+=o.isMesh?1:0);return n;};
    const rock=scene.getObjectByName('Harbor rocky waterfront rocks'), g=rock.geometry, low=meshes(), sphere=g.boundingSphere.radius;
    assert.equal(submitted(g),SHORE,'Low submits the shore rocks alone');
    circuit.update(19,'high');
    assert.ok(submitted(g)>SHORE,'0.000-0.900 km is bare turf on both sides');
    assert.ok(submitted(g)/3<=12_000,`${submitted(g)/3} triangles`);
    assert.equal(meshes()-low,2,'only the workboat and the berths join on High');
    // Where each verge vertex stands: distance round the loop, and metres from the centreline (+ harbour, - inland).
    const p=g.attributes.position, inland=new Set(), harbour=new Set();
    for(let i=SHORE;i<submitted(g);i++){
      const x=p.getX(i)-CIRCUIT_RADIUS, z=-p.getZ(i), side=Math.hypot(x,z)-CIRCUIT_RADIUS;
      const d=((Math.PI-Math.atan2(z,x))*CIRCUIT_RADIUS+CIRCUIT_LENGTH)%CIRCUIT_LENGTH;
      assert.ok(Math.abs(side)>=12.5,`${side} m from the centreline at ${d} m touches the guard rail`);
      assert.ok(Math.abs(side)<=40&&p.getY(i)<2.1,`off the verge at ${d} m`);
      if(side>0)assert.ok(d<830||d>1690,`${d} m blocks the view of the surf and the berths`);
      (side>0?harbour:inland).add(Math.floor(d/50));
    }
    assert.equal(inland.size,40,'every 50 m of the inland verge');
    for(let k=0;k<16;k++)assert.ok(harbour.has(k),`bare harbour verge at ${k*50} m`);
    circuit.update(19,'low');
    assert.equal(submitted(g),SHORE);
    assert.equal(g.boundingSphere.radius,sphere,'Low keeps the shore culling sphere');
  }finally{circuit.dispose();}
});
