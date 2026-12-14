// Relief pass round two: the Tokyo tunnel lining and rail deck wear the tokyo-concrete set on Medium and above;
// without the set (Low, a failed load) the tunnel is drawn exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { RACE_TRACKS } from '../src/game.js';
import { SCENERY_CHUNK_METRES, createSceneryKit } from '../src/world-tour-scenery.js';
import { createTunnelKit } from '../src/world-tour-tunnels.js';
import { TOKYO_CONCRETE_TILE, createTokyoConcrete } from '../src/tokyo-concrete.ts';
import { buildShaderRack } from '../src/world-tour-shader-rack.ts';
import { trackLook, detailedTrackLook } from '../src/track-look.ts';
import { MATERIAL_MANIFEST } from '../src/material-manifest.ts';

const maps = () => ({ map: new THREE.Texture(), normalMap: new THREE.Texture(), roughnessMap: new THREE.Texture(), aoMap: new THREE.Texture() });
const meshes = root => { const found = []; root.traverse(o => { if (o.isMesh) found.push(o); }); return found; };
const hyperdrive = RACE_TRACKS.tokyo.sections.find(s => s.type === 'boost-tunnel');
const chunkOf = section => Math.floor((section.from + 200) / SCENERY_CHUNK_METRES);

test('Tokyo names the concrete set as its lining on Medium and above only', () => {
  assert.equal(trackLook('tokyo').lining, 'tokyo-concrete');
  assert.ok(MATERIAL_MANIFEST['tokyo-concrete'], 'the set is in the material manifest');
  assert.equal(detailedTrackLook('tokyo', 'low'), undefined);
  assert.equal(MATERIAL_MANIFEST['tokyo-concrete'].tileMetres, TOKYO_CONCRETE_TILE);
  assert.equal(24 % TOKYO_CONCRETE_TILE, 0, 'a 24 m lining segment tiles without a seam');
  assert.equal(28 % TOKYO_CONCRETE_TILE, 0, 'a 28 m rail span tiles without a seam');
});

test('a lining material is one owned PBR material per colour, laid out in metres by the vertex shader', () => {
  const set = maps(), concrete = createTokyoConcrete(set);
  const wall = concrete.material('#444b5f'), ceiling = concrete.material('#59627c');
  assert.equal(concrete.material('#444b5f'), wall);
  assert.notEqual(wall, ceiling);
  for (const key of ['map', 'normalMap', 'roughnessMap', 'aoMap']) assert.equal(wall[key], set[key], key);
  assert.equal(wall.customProgramCacheKey(), ceiling.customProgramCacheKey(), 'every colour shares one program');
  const shader = { vertexShader: 'void main() {\n#include <uv_vertex>\n}' };
  wall.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /vNormalMapUv = concreteUv/);
  assert.match(shader.vertexShader, /USE_INSTANCING/, 'instanced boxes take their size from the instance matrix');
  assert.throws(() => wall.onBeforeCompile({ vertexShader: 'void main() {}' }), /shader chunks moved/);
  concrete.dispose();
});

test('the rail deck wears an owned copy of the kit material: vertex colours kept, the shared material untouched', () => {
  const base = new THREE.MeshStandardMaterial({ name: 'Street structure', vertexColors: true, roughness: .8 });
  const set = maps(), concrete = createTokyoConcrete(set), deck = concrete.deck(base);
  assert.notEqual(deck, base);
  assert.equal(concrete.deck(base), deck);
  assert.equal(deck.vertexColors, true);
  assert.equal(deck.map, null, 'the kit\'s vertex colours stay the albedo');
  assert.equal(deck.normalMap, set.normalMap);
  assert.equal(base.normalMap, null);
  assert.equal(base.roughness, .8);
  assert.equal(base.onBeforeCompile, new THREE.MeshStandardMaterial().onBeforeCompile, 'no shader edit on the shared material');
  concrete.dispose();
});

test('with the set the Hyperdrive tunnel gains lining materials and relief parts; without it nothing changes', () => {
  const kit = createSceneryKit(), tunnels = createTunnelKit(kit), sections = RACE_TRACKS.tokyo.sections;
  const plain = meshes(tunnels.buildChunk('tokyo', chunkOf(hyperdrive), sections, true));
  assert.ok(plain.every(mesh => mesh.material.map === null), 'no set: the flat kit materials, as on Low');
  tunnels.line(maps());
  const lined = meshes(tunnels.buildChunk('tokyo', chunkOf(hyperdrive), sections, true));
  const textured = lined.filter(mesh => mesh.material.name === 'tokyo_concrete_lining');
  assert.ok(textured.length >= plain.length - 4, 'walls, bands, pilasters and ceiling are lined');
  assert.ok(lined.length >= plain.length + 5 * 6, `each 24 m segment gains relief parts (${plain.length} -> ${lined.length})`);
  for (const name of ['lining rib', 'service walkway', 'cable tray']) assert.ok(lined.some(mesh => mesh.name === name), name);
  // Relief stays outside the driven width (ROAD_LIMIT 11.4 m plus the car's half width) and under the ceiling.
  for (const mesh of lined.filter(mesh => ['service walkway', 'cable tray'].includes(mesh.name))) {
    assert.ok(Math.abs(mesh.position.x) - mesh.scale.x / 2 >= 12.4, `${mesh.name} clears the road`);
  }
  const other = meshes(tunnels.buildChunk('alpine', Math.floor(RACE_TRACKS.alpine.sections.find(s => s.type === 'tunnel').from / SCENERY_CHUNK_METRES) + 1, RACE_TRACKS.alpine.sections));
  assert.ok(other.every(mesh => mesh.material.name !== 'tokyo_concrete_lining'), 'other tracks keep their own tunnels');
  tunnels.line(null);
  const again = meshes(tunnels.buildChunk('tokyo', chunkOf(hyperdrive), sections, true));
  assert.equal(again.length, plain.length, 'the set leaving restores the flat tunnel');
  assert.ok(again.every(mesh => mesh.material.map === null));
  tunnels.dispose(); kit.dispose();
});

test('the shader rack warms the lining both instanced and plain before a race', () => {
  const kit = createSceneryKit(), tunnels = createTunnelKit(kit);
  tunnels.line(maps());
  const rack = buildShaderRack('tokyo', kit, tunnels);
  assert.equal(rack.visible, false);
  const lined = meshes(rack).filter(mesh => mesh.material.name === 'tokyo_concrete_lining');
  assert.ok(lined.some(mesh => mesh.isInstancedMesh), 'instanced variant');
  assert.ok(lined.some(mesh => !mesh.isInstancedMesh), 'plain variant, as in a chunk with under three copies');
  tunnels.dispose(); kit.dispose();
});

test('world-tour-scene.js hands the rack to its own module and lines the tunnels through the tunnel kit', () => {
  const scene = readFileSync(new URL('../src/world-tour-scene.js', import.meta.url), 'utf8');
  assert.doesNotMatch(scene, /function shaderRack/);
  assert.match(scene, /buildShaderRack\(/);
  assert.match(scene, /tunnelKit\.line\(/);
});

test('detached Tokyo lining shares its derived materials while the texture owner is cached', () => {
  const kit = createSceneryKit(), tunnels = createTunnelKit(kit);
  const source = new THREE.MeshStandardMaterial(maps());
  const base = new THREE.MeshStandardMaterial({ vertexColors: true });
  tunnels.line(source);
  const set = tunnels.lining, lining = set.material('#444b5f'), deck = set.deck(base);
  let wallsFreed = 0, deckFreed = 0;
  lining.addEventListener('dispose', () => wallsFreed++);
  deck.addEventListener('dispose', () => deckFreed++);
  tunnels.line(null);
  assert.equal(tunnels.lining, null, 'detaching still selects the procedural material');
  assert.deepEqual([wallsFreed, deckFreed], [0, 0], 'cached source still owns the derived materials');
  tunnels.line(source);
  assert.equal(tunnels.lining.material('#444b5f'), lining);
  assert.equal(tunnels.lining.deck(base), deck);
  base.dispose();
  assert.equal(deckFreed, 1, 'the deck clone does not hold a released kit material');
  tunnels.line(null);
  source.dispose();
  assert.deepEqual([wallsFreed, deckFreed], [1, 1], 'source eviction frees the retained lining once');
  tunnels.dispose(); kit.dispose();
});

test('changing the concrete owner and shutting down release exactly one lining without owning its textures', () => {
  const kit = createSceneryKit(), tunnels = createTunnelKit(kit);
  const source = new THREE.MeshStandardMaterial(maps()), other = new THREE.MeshStandardMaterial(maps());
  tunnels.line(source);
  const old = tunnels.lining.material('#444b5f');
  let oldReleased = 0, newReleased = 0, textureReleased = 0;
  old.addEventListener('dispose', () => oldReleased++);
  other.normalMap.addEventListener('dispose', () => textureReleased++);
  tunnels.line(null);
  tunnels.line(other);
  const current = tunnels.lining.material('#444b5f');
  assert.notEqual(current, old);
  current.addEventListener('dispose', () => newReleased++);
  source.dispose();
  assert.equal(tunnels.lining.material('#444b5f'), current, 'the displaced owner cannot clear the current binding');
  tunnels.dispose();
  other.dispose();
  assert.deepEqual([oldReleased, newReleased, textureReleased], [1, 1, 0]);
  kit.dispose();
});
