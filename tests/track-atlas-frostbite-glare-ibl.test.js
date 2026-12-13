import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial} from 'three';
import {addFrostbiteRoadIce} from '../src/courses/frostbite-road-ice.ts';

test('bright environment reflections are softened on the Frostbite road without flattening diffuse light',()=>{
  const mat=new MeshStandardMaterial();
  const strength=addFrostbiteRoadIce(mat);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',
    fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>\n#include <lights_fragment_end>'};
  mat.onBeforeCompile(shader,null);
  assert.equal(shader.uniforms.atlasIceStrength,strength);
  assert.match(shader.fragmentShader,/#include <lights_fragment_end>\s+if \(atlasIceStrength/);
  assert.match(shader.fragmentShader,/reflectedLight\.indirectSpecular\s*\*=/);
  assert.doesNotMatch(shader.fragmentShader,/reflectedLight\.(directDiffuse|indirectDiffuse)\s*\*=/);
  const entrance = shader.fragmentShader.match(/if \(entranceSpecular > 0\.0\) \{([^}]+)\}/)?.[1];
  assert.match(entrance ?? '', /reflectedLight\.directSpecular\s*\*=.*entranceSpecular \* atlasIceStrength/);
  assert.equal([...shader.fragmentShader.matchAll(/reflectedLight\.directSpecular\s*\*=/g)].length,1,
    'the separate entrance knee must not alter direct reflections anywhere else');
  assert.equal(mat.map,null);
  assert.equal(mat.depthWrite,true);
  mat.dispose();
});
