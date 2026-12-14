import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { addFrostbiteRoadIce } from '../src/courses/frostbite-road-ice.ts';

test('glacial ice changes shading on the shared opaque road, without another mesh or a Low shader swap', () => {
  const scene = new THREE.Scene(), race = createFrostbiteRaceScene(scene);
  try {
    race.update(900,'medium');
    const road = race.group.getObjectByName('race-road');
    const material = road.material, geometry = road.geometry;
    const hook = material.onBeforeCompile;
    const chunks = [];
    race.group.traverse(node => { if (node.name === 'race-road') chunks.push(node); });
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every(chunk => chunk.material === material));
    assert.equal(material.transparent,false);
    assert.equal(material.depthWrite,true);
    assert.match(material.customProgramCacheKey(), /frostbite-road-ice/);
    const shader = { uniforms:{}, vertexShader:THREE.ShaderLib.standard.vertexShader, fragmentShader:THREE.ShaderLib.standard.fragmentShader };
    hook(shader,null);
    assert.match(shader.vertexShader,/atlasIcePosition = position.xz/);
    assert.match(shader.fragmentShader,/roughnessFactor = mix\(roughnessFactor/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \+=/);
    assert.equal(shader.uniforms.atlasIceStrength.value,1);
    race.update(957,'low');
    assert.equal(shader.uniforms.atlasIceStrength.value,0);
    assert.equal(material.onBeforeCompile,hook);
    assert.equal(road.material,material);
    assert.equal(road.geometry,geometry);
    race.update(963,'high');
    assert.equal(shader.uniforms.atlasIceStrength.value,1);
  } finally { race.dispose(); }
});

test('ice pressure seams and powder banks use stable filtered shading in the opaque pass', () => {
  const material = new THREE.MeshStandardMaterial();
  const shader = { uniforms:{}, vertexShader:THREE.ShaderLib.standard.vertexShader, fragmentShader:THREE.ShaderLib.standard.fragmentShader };
  addFrostbiteRoadIce(material);
  material.onBeforeCompile(shader,null);
  const source = shader.fragmentShader;
  assert.match(source,/footprint\s*=\s*max\(fwidth\(pressure\),fwidth\(split\)/);
  assert.match(source,/seam\s*=\s*max\(pressureCore,pressureBranch[^;]+\*fine\*atlasIceStrength/);
  assert.match(source,/powderBank\s*=\s*atlasIceStrength[\s\S]*fine/);
  assert.match(source,/glaze\s*=\s*[^;]+\(1\.0\s*-\s*powderBank/);
  assert.match(source,/roughnessFactor\s*=\s*mix\(roughnessFactor[^;]*powderBank/);
  assert.doesNotMatch(source,/texture(?:2D)?\s*\(|\btime\b|gl_FragDepth\s*=|\bdiscard\s*;/);
});

test('Frostbite glaze keeps a roughness floor so the sun does not blow out the chase view',()=>{
  const material=new THREE.MeshStandardMaterial();
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  addFrostbiteRoadIce(material);
  material.onBeforeCompile(shader);
  const glazeRoughness=Number(shader.fragmentShader.match(/roughnessFactor\s*=\s*mix\(roughnessFactor,\s*([.\d]+),\s*glaze/)?.[1]);
  assert.ok(glazeRoughness>=.27&&glazeRoughness<=.34,'keep soft highlights with recognizable ice contrast');
  material.dispose();
});

test('frost ribbons and deep blue glaze stay separable with the existing stable shader fields', () => {
  const material = new THREE.MeshStandardMaterial();
  try {
    addFrostbiteRoadIce(material);
    const shader = { uniforms:{}, vertexShader:THREE.ShaderLib.standard.vertexShader, fragmentShader:THREE.ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader);
    const match = shader.fragmentShader.match(/diffuseColor\.rgb = diffuseColor\.rgb\*\(1\.0 - ([.\d]+)\*glaze\)\s*\+ vec3\(([.\d]+),([.\d]+),([.\d]+)\)\*powderBank \+ vec3\(([.\d]+),([.\d]+),([.\d]+)\)\*seam/);
    assert.ok(match, 'reuse the same filtered glaze, frost bank and seam fields');
    const [, dark, red, green, blue, , , seamBlue] = match.map(Number);
    assert.ok(dark >= .23 && dark <= .34, 'glaze must read as deep ice rather than flat grey');
    assert.ok(red >= .045 && green > red && blue > green, 'the frost bank must read as a cool pale ribbon');
    assert.ok(seamBlue <= .14, 'thin seams must not become white glare');
    assert.deepEqual(Object.keys(shader.uniforms), ['atlasIceStrength']);
  } finally { material.dispose(); }
});
