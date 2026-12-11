import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { CANYON_GAP } from '../src/track-profile-road.ts';
import { createCanyonBridgeScenery } from '../src/canyon-bridge-scenery.ts';

test('the existing bridge mesh shades ravine rock but not the concrete structure',()=>{
  const scene=new Scene(), bridge=createCanyonBridgeScenery(scene);
  const route={point:(s,x=0)=>[x,-s],elevation:()=>0,heading:()=>0};
  const origin=new Vector3(), metres=(CANYON_GAP.from+CANYON_GAP.to)/2;
  try {
    bridge.update(route,metres,origin,'medium');
    const mesh=scene.getObjectByName('Canyon broken bridge structure');
    assert.equal(scene.children.length,1);
    const geometry=mesh.geometry, rock=geometry.getAttribute('atlasPatinaMask');
    assert.ok(rock,'the shared mesh must distinguish the ravine rock from the bridge');
    const first=geometry.userData.bridgeStructuralVertices;
    assert.equal(rock.count,geometry.getAttribute('position').count);
    assert.ok(first>0&&first<rock.count);
    for(let i=0;i<rock.count;i++)assert.equal(rock.getX(i),i>=first?1:0);
    const indices=geometry.index;
    for(let i=0;i<indices.count;i+=3){
      const band=rock.getX(indices.getX(i));
      assert.equal(rock.getX(indices.getX(i+1)),band);
      assert.equal(rock.getX(indices.getX(i+2)),band);
    }
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/atlasSandstoneDetail\s*\*\s*vCanyonPatinaMask/);
    const strength=shader.uniforms.atlasSandstoneDetail;
    assert.equal(strength.value,.65);
    bridge.update(route,metres,origin,'low');
    assert.equal(strength.value,0);
    bridge.update(route,metres,origin,'high');
    assert.equal(strength.value,1);
    assert.equal(mesh.geometry,geometry);
    assert.equal(scene.children.length,1);
  } finally {bridge.dispose();}
});
