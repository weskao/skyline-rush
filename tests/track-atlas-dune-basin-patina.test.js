import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';

test('exposed Dune basin strata reuse one material and turn on only near the high/medium basin',()=>{
  const scene=createDuneTerrain();
  try{
    const tiles=scene.group.children.filter(o=>o.name==='Dune sand terrain');
    assert.equal(tiles.length,205);
    const mesh=tiles.find(o=>o.userData.basinOutcrop);
    assert.ok(mesh);
    const mat=mesh.material,geo=mesh.geometry,vertices=geo.attributes.position;
    const sample={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    mat.onBeforeCompile(sample);
    const rock=sample.uniforms.atlasDuneBasinRock;
    scene.update(0,0,'high',{edgeId:'canyon-switchbacks',localS:100}); assert.equal(rock.value,0);
    scene.update(0,0,'high',{edgeId:'canyon-air-crossing',localS:200}); assert.equal(rock.value,0);
    scene.update(0,0,'high',{edgeId:'dry-wash-cut',localS:0}); assert.equal(rock.value,.88);
    scene.update(0,0,'high',{edgeId:'dry-wash-cut',localS:200}); assert.equal(rock.value,.88);
    scene.update(0,0,'high',{edgeId:'sandstorm-climb',localS:250}); assert.ok(rock.value>0&&rock.value<.88);
    scene.update(0,0,'low',{edgeId:'stone-ring-outlet',localS:500}); assert.equal(rock.value,0);
    scene.update(0,0,'medium',{edgeId:'stone-ring-outlet',localS:500}); assert.ok(rock.value>.2&&rock.value<.7);
    scene.update(0,0,'high',{edgeId:'stone-ring-outlet',localS:500}); assert.ok(rock.value>=.7);
    const currentTiles=scene.group.children.filter(o=>o.name==='Dune sand terrain');
    assert.equal(currentTiles.length,tiles.length);
    assert.ok(currentTiles.every((tile,i)=>tile===tiles[i]&&tile.material===mat));
    assert.equal(mat.map,null);
    assert.equal(mesh.geometry,geo);
    assert.equal(geo.attributes.position,vertices);
    assert.match(sample.fragmentShader,/slopeMask/);
  }finally{scene.dispose();}
});
