import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { createUpcomingEnvironment } from '../src/upcoming-scenes/frostbite-canyon.ts';

test('finite crystal ice gets a depth gradient without replacing the sorted draw or showroom look',()=>{
  const race=createFrostbiteRaceScene(new THREE.Scene());
  const showroom=createUpcomingEnvironment(new THREE.Scene());
  try{
    const field=race.group.getObjectByName('cyan-crystals'),plain=showroom.group.getObjectByName('cyan-crystals');
    const {geometry,material}=field, p=geometry.getAttribute('position'), rgb=geometry.getAttribute('color');
    assert.ok(field.isInstancedMesh && field.count>24);
    assert.equal(material.transparent,true);
    assert.equal(material.opacity,plain.material.opacity);
    assert.deepEqual(geometry.index.array,plain.geometry.index.array);
    assert.deepEqual(p.array,plain.geometry.getAttribute('position').array);
    assert.equal(plain.geometry.getAttribute('color'),undefined,'showroom geometry is not retinted');
    assert.equal(rgb?.count,p.count,'vertex pigment stays on the one existing geometry');
    const blue=new Set(Array.from({length:rgb.count},(_,i)=>rgb.getZ(i)));
    assert.ok(blue.size>=12,'recesses, dense ice and pale tips have different depth');
    assert.ok(Math.min(...rgb.array)>=.32&&Math.max(...rgb.array)<=1);
    const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader);
    const faded=shader.uniforms.atlasFrostbiteFieldColour;
    assert.match(THREE.ShaderChunk.color_pars_vertex,/varying vec4 vColor/);
    assert.match(shader.vertexShader,/#ifdef USE_COLOR\s+vColor\.rgb = mix\(vec3\(1\.0\), vColor\.rgb, atlasFrostbiteFieldColour\)/);
    assert.equal(shader.fragmentShader,THREE.ShaderLib.standard.fragmentShader,'never add per-fragment instructions beyond built-in vertex colour');
    for(const [q,on] of [['high',1],['low',0],['medium',1]]){
      race.update(955,q,2,true);
      assert.equal(faded.value,on);
      assert.equal(field.material,material);
      assert.equal(field.geometry,geometry);
    }
  }finally{race.dispose();showroom.dispose();}
});
