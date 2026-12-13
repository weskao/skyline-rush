import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, ShaderLib } from 'three';
import { createClassicRoadRender } from '../src/classic-road-render.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { roadRibbon } from '../src/geometry.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

test('the finite Canyon aerial corridor adds transparent edge cues without rebuilding or solidifying the deck', () => {
  const segments=24, box=new BoxGeometry(), material=new MeshBasicMaterial({transparent:true,opacity:.28,depthWrite:false});
  const stock=new MeshBasicMaterial(), deck=new InstancedMesh(box,material,segments);
  const pool=()=>new InstancedMesh(box,stock,segments*3);
  const geometry=roadRibbon(segments);
  const groups={road:new Mesh(geometry,stock), laneLines:pool(), curbs:pool(), edgeLines:pool(),
    railLights:pool(), tunnelRoofs:pool(), tunnelWalls:pool(), shortcutDeck:deck,surfaceMarks:pool()};
  const work=new Matrix4();
  const put=(mesh,i,x,y,z,w,h,l) => mesh.setMatrixAt(i,work.makeScale(w,h,l).setPosition(x,y,z));
  try {
    const renderer=createClassicRoadRender(groups,segments,put,2.5);
    const update=(id,finite,detailed,sparse=true)=>renderer.update(
      id,classicRoadRoute(id),5345,RACE_TRACKS[id].sections,sparse,true,finite,false,6,detailed);
    update('canyon',true,false);
    const vertices=deck.instanceMatrix.array.slice(),updateCount=deck.instanceMatrix.version;
    const shader={uniforms:{},vertexShader:ShaderLib.basic.vertexShader,fragmentShader:ShaderLib.basic.fragmentShader};
    material.onBeforeCompile(shader);
    const enable=shader.uniforms.atlasCanyonFlightGuide;
    assert.ok(enable,'the existing transparent draw needs an independently gated Canyon guide');
    assert.equal(enable.value,0);
    const version=material.version,key=material.customProgramCacheKey();
    update('canyon',true,true);
    assert.equal(enable.value,1,'High on touch still has the narrow guide');
    assert.deepEqual(deck.instanceMatrix.array,vertices);
    assert.equal(deck.instanceMatrix.version,updateCount);
    assert.equal(material.version,version);
    assert.equal(material.customProgramCacheKey(),key);
    assert.equal(material.transparent,true);
    assert.equal(material.depthWrite,false);
    assert.equal(deck.geometry,box);
    assert.match(shader.fragmentShader,/diffuseColor\.a\s*\*=.*canyonGuide/);
    assert.doesNotMatch(shader.fragmentShader,/uniform float \w*Time/);
    for (const [id,finite,detailed] of [['aurora',true,true],['canyon',false,true],['canyon',true,false]]) {
      update(id,finite,detailed);assert.equal(enable.value,0);
    }
  } finally {box.dispose();geometry.dispose();material.dispose();stock.dispose();}
});
