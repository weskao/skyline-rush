import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial,Raycaster,ShaderLib,Vector3} from 'three';
import {sampleMonsoonRoute} from '../src/courses/monsoon-ruins.ts';
import {monsoonTerrainMesh} from '../src/courses/monsoon-terrain-mesh.ts';
import {setupMonsoonGroundPatina} from '../src/courses/monsoon-terrain-patina.ts';

test('a bank of the next road leg seen from below is lit as ground, not left black',()=>{
  const material=new MeshStandardMaterial({vertexColors:true,side:2});
  const banks=[3120,3360].map(from=>monsoonTerrainMesh(from,from+240,-1,material,{mud:'#60705d',jungle:'#334931'},false));
  try{
    const {point,forward,right}=sampleMonsoonRoute('ground',2800);
    const f=new Vector3(...forward), eye=new Vector3(...point).addScaledVector(f,-8.5).add(new Vector3(0,4,0));
    let below=0;
    for(let yaw=8;yaw<=32;yaw+=4)for(let pitch=2;pitch<=14;pitch+=2){
      const a=yaw*Math.PI/180,p=pitch*Math.PI/180;
      const ray=f.clone().multiplyScalar(Math.cos(a)*Math.cos(p)).addScaledVector(new Vector3(...right),-Math.sin(a)*Math.cos(p));
      ray.y+=Math.sin(p);
      const hit=new Raycaster(eye,ray.normalize(),0,700).intersectObjects(banks)[0];
      if(hit&&hit.face.normal.y*ray.dot(hit.face.normal)>0)below++;
    }
    assert.ok(below>5,`the chase view at 2.8 km sees the underside in ${below} directions`);
    setupMonsoonGroundPatina(material);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader,{});
    const turned=shader.fragmentShader.indexOf('normal=-normal');
    assert.ok(turned>shader.fragmentShader.indexOf('#include <normal_fragment_maps>'),'the underside keeps its downward normal');
    assert.ok(turned<shader.fragmentShader.indexOf('#include <lights_fragment_begin>'),'the normal is turned before the lights read it');
  }finally{banks.forEach(b=>b.geometry.dispose());material.dispose();}
});
