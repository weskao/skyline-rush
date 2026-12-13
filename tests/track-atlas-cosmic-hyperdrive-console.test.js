import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib, Vector3, Raycaster } from 'three';
import { createCosmicHyperdriveMaterial, createCosmicHyperdriveShell } from '../src/cosmic-hyperdrive-shell.ts';
import { trackFrame } from '../src/track-paths.ts';

test('Cosmic detailed hyperdrive walls have a paired recessed amber console and tall violet rib lens',()=>{
  const material=createCosmicHyperdriveMaterial();
  const make=details=>createCosmicHyperdriveShell(5060,5160,5060,5500,material,details,details);
  const detailed=make(true),low=make(false);
  try {
    const frame=trackFrame('cosmic',5072,true);
    const center=new Vector3(frame.point.x,frame.point.y,frame.point.z);
    const across=new Vector3(...frame.right),up=new Vector3(...frame.up),ahead=new Vector3(...frame.forward);
    const {position,color}=detailed.geometry.attributes;
    const amber=[[],[]],violet=[[],[]],point=new Vector3();
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).sub(center);
      const x=point.dot(across),y=point.dot(up),z=point.dot(ahead);
      if(Math.abs(z)>2 || Math.abs(x)<13)continue;
      const r=color.getX(i),g=color.getY(i),b=color.getZ(i),side=x<0?0:1;
      if(y>1.4&&y<3.7&&r>.6&&g>.23&&r-b>.43)amber[side].push([x,y,z]);
      if(y>7&&y<13&&b>.88&&r>.55)violet[side].push([x,y,z]);
    }
    for(const points of amber){
      assert.equal(points.length,24,'one boxed amber lens per rib side rather than another draw');
      assert.ok(new Set(points.map(([x])=>Math.round(x*100))).size>=3,'amber lens follows the slanted wall panel');
      assert.ok(points.every(([x])=>Math.abs(x)>=13.8));
    }
    for(const points of violet){
      assert.equal(points.length,4,'reused opaque chunk needs only a single lens quad per upright');
      const heights=points.map(v=>v[1]);
      assert.ok(Math.max(...heights)-Math.min(...heights)>=2.7,'vertical light reads from the road');
    }
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/cosmicConsole/);
    assert.equal(detailed.geometry.index.count-low.geometry.index.count,60,'four existing ribs plus opening frame; only ten quads added');
    const ray=new Raycaster(center.clone(),up,.01,15);
    for(let lane=-12;lane<=12;lane+=2){
      ray.ray.origin.copy(center).addScaledVector(across,lane);
      assert.equal(ray.intersectObject(detailed,false).length,0);
    }
  }finally{detailed.geometry.dispose();low.geometry.dispose();material.dispose();}
});
