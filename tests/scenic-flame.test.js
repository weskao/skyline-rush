import test from 'node:test';
import assert from 'node:assert/strict';
import { createScenicFlame, createScenicWaterfall, updateScenicFlow } from '../src/scenic-flame.ts';

test('distant flames use one depth-tested front-facing and fogged surface', () => {
  const material = createScenicFlame();
  assert.ok(material.depthTest);
  assert.ok(material.fog);
  assert.ok(material.transparent);
  assert.equal(material.depthWrite, false);
  const uniforms = material.uniforms;
  updateScenicFlow(material, 3, false);
  assert.equal(uniforms.flowTime.value, 3);
  updateScenicFlow(material, 28, true);
  assert.equal(uniforms.flowTime.value, 0);
  updateScenicFlow(material, Infinity, false);
  assert.equal(uniforms.flowTime.value, 0);
  assert.equal(material.uniforms, uniforms, 'reuse shader and uniforms between frames');
  material.dispose();
});

test('Skyfall waterfalls share one cached material and animate the flow without moving the geometry', async () => {
  const { createSkyfallWorld } = await import('../src/courses/skyfall-world.ts');
  const { Scene } = await import('three');
  const world = createSkyfallWorld(new Scene(), 'high');
  const waterfalls = world.group.children.filter(o => o.name === 'Skyfall hanging waterfall');
  assert.ok(waterfalls.length >= 2);
  const y = waterfalls.map(o => o.position.y);
  const material = waterfalls[0].material;
  assert.ok(waterfalls.every(o => o.material === material));
  assert.ok(material.forceSinglePass);
  world.update(3.5, false);
  assert.equal(material.uniforms.flowTime.value, 3.5);
  assert.deepEqual(waterfalls.map(o => o.position.y), y);
  world.update(5.1, true);
  assert.equal(material.uniforms.flowTime.value, 0);
  let disposals = 0;
  material.addEventListener('dispose', () => disposals++);
  world.dispose();
  world.dispose();
  assert.equal(disposals, 1);
});

test('the crater has a hot root and a widening cooled plume in the original single draw',()=>{
  const flame=createScenicFlame(), water=createScenicWaterfall('#69aebd','cascade');
  try{
    assert.match(flame.fragmentShader,/vec3 color = mix\(hotCore, cooledAsh, cooling\)/);
    assert.match(flame.fragmentShader,/cooling\s*=\s*smoothstep\(\.30,\s*\.80,\s*h\)/);
    assert.match(flame.vertexShader,/p\.xz\s*\*=\s*1\.\s*\+\s*smokeSpread/);
    assert.doesNotMatch(water.vertexShader,/smokeSpread/);
    assert.ok(flame.forceSinglePass);
    assert.ok(flame.depthTest && !flame.depthWrite);
    updateScenicFlow(flame,14,true);
    assert.equal(flame.uniforms.flowTime.value,0);
  }finally{flame.dispose();water.dispose();}
});
