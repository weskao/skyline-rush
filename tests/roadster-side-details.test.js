import assert from 'node:assert/strict';
import test from 'node:test';
import { BackSide, Box3, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { roadsterBody } from '../src/roadster-fidelity.js';
import { createRoadsterSideDetails } from '../src/roadster-side-details.ts';

function testSeating(body) {
  const detail=createRoadsterSideDetails(body);
  assert.equal(detail.children.length,1,'both flanks share one draw');
  assert.equal(detail.children[0].material.vertexColors,true);
  const mesh=detail.children[0];
  assert.ok((mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3<=320,'details stay on a small static mesh');
  const position=mesh.geometry.getAttribute('position');
  assert.ok(position.count>=100);
  const source=new Mesh(body.geometry,new MeshStandardMaterial({side:DoubleSide}));
  source.matrixAutoUpdate=false;
  source.matrixWorld.copy(body.matrix);
  const ray=new Raycaster(),origin=new Vector3(),dir=new Vector3();
  const colors=mesh.geometry.getAttribute('color'), pointColors=new Set();
  let left=0,right=0, minY=Infinity,maxY=-Infinity;
  for (let i=0;i<position.count;i++){
    const x=position.getX(i), side=Math.sign(x), y=position.getY(i),z=position.getZ(i);
    if(side<0)left++;else right++;
    assert.ok(Math.abs(x)>.58);
    ray.set(origin.set(side*3,y,z),dir.set(-side,0,0));
    const [hit]=ray.intersectObject(source);
    assert.ok(hit,'each submitted patch point has its own surface below it');
    const offset=side*(x-hit.point.x);
    assert.ok(offset>=.0001&&offset<=.0025,`surface seating: ${offset} at ${y},${z}`);
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    pointColors.add(new Color().fromBufferAttribute(colors,i).getHexString());
  }
  assert.ok(Math.abs(left-right)<26,'mirrored paths may subdivide differently where source triangles differ');
  assert.ok(minY<.45&&maxY>.83,'details cover rocker and belt');
  assert.ok(pointColors.size>=3,'edge tint is subtler than door-gap occlusion');
  const bounds=new Box3().setFromBufferAttribute(position);
  assert.ok(Math.abs(bounds.min.x+bounds.max.x)<.002);
  source.material.dispose();
  return detail;
}

test('Roadster side profiles skin both door seams, belt and rocker in one material batch',()=>{
  const body=new Mesh(roadsterBody(),new MeshStandardMaterial({side:BackSide,name:'original'}));
  const group=new Group();
  group.position.set(2,3,4);
  group.add(body);
  const detail=testSeating(body);
  assert.equal(body.material.name,'original');
  assert.equal(body.material.side,BackSide);
  assert.equal(body.parent,group);
  assert.ok(detail.children[0].geometry.boundingBox===null || !detail.children[0].geometry.boundingBox.isEmpty());
});

test('details are in mesh-parent coordinates even for a decoded, quantized mesh transform',()=>{
  const geometry=roadsterBody().translate(0,-.68,.05).scale(.5,.5,.5);
  const body=new Mesh(geometry);
  body.scale.setScalar(2); body.position.set(0,.68,-.05);
  body.updateMatrix();
  testSeating(body);
});

test('closed R2 seams use soft grey on the painted panel and smoke tones on glass', async () => {
  const {roadsterCanopy}=await import('../src/roadster-fidelity.js');
  const {makeRoadsterUpperShutLine}=await import('../src/roadster-upper-shutline.ts');
  const detail=createRoadsterSideDetails(new Mesh(roadsterBody())).children[0];
  const {position,color}=detail.geometry.attributes;
  const rails=Array.from({length:position.count},(_,i)=>i).filter(i=>position.getY(i)>.60);
  assert.ok(rails.length>20);
  assert.ok(rails.every(i=>color.getX(i)>.18 && color.getX(i)<.40), 'white-panel seam is mid-grey');
  const upper=makeRoadsterUpperShutLine(new Mesh(roadsterCanopy())).getAttribute('color');
  assert.ok(upper.getX(0)>.025 && upper.getX(0)<.060, 'roof seam sits close to smoked glazing');
});
