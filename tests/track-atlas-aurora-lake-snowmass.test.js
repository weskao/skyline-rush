import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Scene } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';

test('the reference lakeshore grows snow peaks within its own distance window in one mountain draw', () => {
  const scene = new Scene();
  const backdrop = createClassicBackdrop(scene, new BoxGeometry(), () => {});
  const { mountains, updateSky } = backdrop;
  const shader = { uniforms:{}, vertexShader:'#include <begin_vertex>', fragmentShader:'#include <color_fragment>\n#include <fog_fragment>' };
  updateSky('aurora','track',false,'high',0,810);
  mountains.material.onBeforeCompile(shader,undefined);
  const strength=shader.uniforms.auroraLakeSnowmass;
  assert.equal(strength?.value,1,'810 m should show the full far-shore range');
  const geometry=mountains.geometry, matrix=mountains.instanceMatrix.array.slice();
  assert.equal(mountains.count,30);
  assert.match(shader.vertexShader, /auroraLakeSnowmass[^;]*lakeMask[^;]*crest/);
  assert.match(shader.fragmentShader, /gl_FragColor\.rgb[^;]*vAuroraLakePeak/);
  updateSky('aurora','track',false,'medium',4,950);
  assert.equal(strength.value,1);
  assert.equal(mountains.geometry,geometry);
  assert.deepEqual(mountains.instanceMatrix.array,matrix);
  for (const [id,preset,endless,quality,metres] of [
    ['aurora','track',false,'high',1600], ['aurora','track',false,'high',220],
    ['aurora','track',false,'high',NaN], ['aurora','track',false,'low',810],
    ['aurora','snow',false,'high',810], ['aurora','track',true,'high',810],
    ['alpine','track',false,'high',810],
  ]) {
    updateSky(id,preset,endless,quality,0,metres);
    assert.equal(strength.value,0,[id,preset,endless,quality,metres].join('/'));
  }
  assert.equal(mountains.count,30);
  backdrop.disposeInactiveMountainGeometry();
  scene.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
});
