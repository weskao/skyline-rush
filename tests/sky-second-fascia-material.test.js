import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial,ShaderLib} from 'three';
import {installSkyGapRailPaint} from '../src/sky-gap-rail-paint.ts';

test('only the selected left receiving slot can request non-reflective fascia tone',()=>{
  const material=new MeshStandardMaterial();
  const setStream=installSkyGapRailPaint(material,[[579,581]],[[578,0],[659,1]]);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader,null);
  assert.match(shader.vertexShader,/skyRailRow == 578\.0 && gl_InstanceID % 2 == 0/);
  assert.match(shader.vertexShader,/skyRailRow == 659\.0 && gl_InstanceID % 2 == 1/);
  assert.match(shader.vertexShader,/vSkyRailPaint\.w = -1\.0/);
  assert.match(shader.vertexShader,/skyRailRow >= 579\.0 && skyRailRow < 581\.0/);
  assert.match(shader.fragmentShader,/if\s*\(vSkyRailPaint\.w < -\.5\) roughnessFactor = \.92/);
  assert.match(shader.fragmentShader,/if\s*\(vSkyRailPaint\.w < -\.5\) metalnessFactor = \.04/);
  assert.match(shader.fragmentShader,/if\(vSkyRailPaint\.w > \.5 && vSkyRailPaint\.z > \.75\)/);
  assert.deepEqual(Object.keys(shader.uniforms),['skyGapRailStream']);
  setStream(560,false);
  assert.equal(shader.uniforms.skyGapRailStream.value.y,0,'Low/Endless never opt into the matte patch');
});
