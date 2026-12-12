import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,Vector3 } from 'three';
import { atlasLandmarkInFrustum } from './fixtures/atlas-landmark-frustum.mjs';

test('a visible fragment of a broad landmark counts even when its authored root is outside a portrait camera',()=>{
  const camera=new PerspectiveCamera(55,390/844,.1,220);
  camera.position.z=4;camera.lookAt(0,0,-15);camera.updateMatrixWorld();
  const root=new Group(), geo=new BoxGeometry(18,6,3),mat=new MeshBasicMaterial(),slab=new Mesh(geo,mat);
  root.position.set(10,0,-16);root.add(slab);
  try{
    assert.ok(root.getWorldPosition(new Vector3()).project(camera).x>1);
    assert.ok(atlasLandmarkInFrustum(camera,root));
    root.position.x=80;
    assert.equal(atlasLandmarkInFrustum(camera,root),false);
    root.position.set(0,0,14);
    assert.equal(atlasLandmarkInFrustum(camera,root),false);
  }finally{geo.dispose();mat.dispose();}
});
