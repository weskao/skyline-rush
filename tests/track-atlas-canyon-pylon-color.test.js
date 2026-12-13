import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, ShaderLib } from 'three';
import * as pylons from '../src/shortcut-pylon-render.ts';

test('Canyon shortcut pylons use amber warning bands without moving or hiding a colliding post', () => {
  const material = new MeshStandardMaterial({color:'#d9dcda'});
  const geometry = new BoxGeometry();
  const mesh = new InstancedMesh(geometry,material,8);
  try {
    const updatePaint = pylons.installShortcutPylonPaint(material);
    const shader = {uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.canyonShortcutMarkerPaint,'needs separate Canyon finish, not the existing purple Cosmic one');
    const sections = [{type:'shortcut',from:5300,to:5800,x:-7.5,altitude:6}];
    const place = (station,x,height,distance) => [x,height,distance-station];
    const scratch = new Matrix4();
    for (const [track,endless,tier,value,cosmic] of [
      ['canyon',false,'high',1,0],['canyon',false,'medium',1,0],['canyon',false,'low',0,0],
      ['canyon',true,'high',0,0],['cosmic',false,'high',0,1],['aurora',false,'high',0,0],
    ]) {
      updatePaint(track,endless,tier);
      assert.equal(shader.uniforms.canyonShortcutMarkerPaint.value,value);
      assert.equal(shader.uniforms.cosmicShortcutMarkerPaint.value,cosmic);
      if(track==='canyon') {
        pylons.updateFallbackShortcutPylons(mesh,track,endless,sections,5345,place,{quality:tier,altitude:6,preview:false});
        mesh.getMatrixAt(0,scratch);
        assert.deepEqual(scratch.elements.slice(12,15),[-9.699999809265137,6,-5]);
        assert.equal(scratch.elements[5],5);
        assert.ok(mesh.visible&&mesh.material.depthWrite&&!mesh.material.transparent);
      }
    }
  } finally {mesh.dispose(); geometry.dispose(); material.dispose();}
});
