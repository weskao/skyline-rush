import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Color,Scene} from 'three';
import {createCircuitScene} from '../src/circuit-scene.ts';

const color = hex => new Color(hex).toArray();
const original = color('#537d70');
const warmRock = color('#777a64');
const sea = 'Harbor rocky waterfront sea';
const rock = 'Harbor rocky waterfront rocks';

test('Harbor changes only the existing land color on detail-tier transitions', ({mock}) => {
  const graph = new Scene(), harbor = createCircuitScene(graph);
  const [beacon] = harbor.landmarks();
  const group = graph.getObjectByName('Harbor Circuit');
  const ground = group.children.find(o => o.geometry?.type === 'CircleGeometry');
  assert.ok(ground);
  assert.deepEqual(ground.material.color.toArray(), original);
  const untouched = group.children.filter(o=>o!==ground).map(o=>[o,o.geometry,o.material,o.material?.color?.toArray()]);
  const protectedSea = [sea,rock].map(n => group.getObjectByName(n).geometry.getAttribute('color').array.slice());
  const {geometry,material}=ground;
  const version=material.version, change=mock.method(material.color,'set');
  harbor.update(150,'high',32,false);
  assert.deepEqual(material.color.toArray(),warmRock);
  harbor.update(1003,'medium',33,true);
  harbor.update(1466,'high',35,false);
  assert.equal(change.mock.callCount(),1);
  harbor.update(2019,'low',36,false);
  assert.deepEqual(material.color.toArray(),original);
  assert.equal(change.mock.callCount(),2);
  harbor.hide();
  harbor.update(2019,'low',36,true);
  assert.equal(change.mock.callCount(),2);
  assert.equal(ground.geometry,geometry);
  assert.equal(ground.material,material);
  assert.equal(material.version,version);
  assert.equal(harbor.landmarks()[0],beacon);
  for(const [mesh,g,mat,tint] of untouched){
    assert.equal(mesh.geometry,g);
    assert.equal(mesh.material,mat);
    assert.deepEqual(mesh.material?.color?.toArray(),tint);
  }
  for(const [i,n] of [sea,rock].entries()) {
    assert.deepEqual(group.getObjectByName(n).geometry.getAttribute('color').array,protectedSea[i]);
  }
  harbor.dispose();
});
