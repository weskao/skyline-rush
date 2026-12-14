import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, PerspectiveCamera, Scene, Texture } from 'three';
import { warmupShaders } from '../src/shader-warmup.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';

const hit = (scene, camera, stale) => {
  let references = 0;
  warmupShaders({ setRenderTarget() {}, render(world) {
    world.traverseVisible(node => {
      for (const material of [node.material].flat()) {
        if (material && Object.values(material).some(value => stale.has(value))) references++;
      }
    });
  } }, scene, camera, null);
  return references;
};

test('city exit removes every staged Tokyo lining and decal from the next shader warmup', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(), tour = createWorldTourScene(scene);
  const make = () => new MeshStandardMaterial({ map: new Texture(), normalMap: new Texture() });
  const lining = make(), decals = make();
  lining.roughnessMap = lining.aoMap = new Texture();
  const stale = new Set([lining.map, lining.normalMap, lining.roughnessMap, decals.map, decals.normalMap]);
  try {
    tour.detailedLook.line(lining);
    tour.detailedLook.marks(decals);
    tour.update('tokyo', 700, 'high');
    assert.ok(scene.getObjectByName('shader rack tokyo'), 'prepares Tokyo materials');
    assert.ok(hit(scene, camera, new Set([lining.map])) > 0);
    assert.ok(hit(scene, camera, new Set([decals.map])) > 0);
    tour.detailedLook.line(null);
    tour.detailedLook.marks(null);
    tour.hide();
    lining.dispose();
    decals.dispose();
    assert.equal(hit(scene, camera, stale), 0, 'warmup must never resurrect evicted KTX2 textures');
    const next = make();
    try {
      tour.detailedLook.line(next);
      tour.update('tokyo', 700, 'high');
      assert.ok(hit(scene, camera, new Set([next.map])) > 0, 're-entry warms only the current textures');
      assert.equal(hit(scene, camera, stale), 0);
    } finally { next.dispose(); }
  } finally { tour.dispose(); for (const texture of stale) texture.dispose(); }
});

test('Tokyo asset swaps never invalidate another World Tour rack', () => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  const lining = new MeshStandardMaterial({ map: new Texture() });
  const decals = new MeshStandardMaterial({ map: new Texture() });
  try {
    tour.update('taipei', 700, 'high');
    const rack = scene.getObjectByName('shader rack taipei');
    const chunk = scene.getObjectByName('world-tour-taipei-chunk-5');
    assert.ok(rack && chunk);
    tour.detailedLook.line(lining);
    tour.detailedLook.marks(decals);
    tour.detailedLook.line(null);
    tour.detailedLook.marks(null);
    tour.update('taipei', 700, 'high');
    assert.ok(scene.getObjectByName('shader rack taipei') === rack, 'reuse the same Taipei shader rack');
    assert.ok(scene.getObjectByName('world-tour-taipei-chunk-5') === chunk, 'reuse the same Taipei streamed block');
  } finally { tour.dispose(); lining.map.dispose(); decals.map.dispose(); lining.dispose(); decals.dispose(); }
});

test('a retained film texture can rejoin Tokyo after being absent from warmup while detached', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(), tour = createWorldTourScene(scene);
  const lining = new MeshStandardMaterial({ map: new Texture() });
  try {
    tour.detailedLook.line(lining);
    tour.update('tokyo', 700, 'medium');
    const bound = new Set([lining.map]);
    assert.ok(hit(scene, camera, bound) > 0);
    tour.detailedLook.line(null);
    tour.hide();
    assert.equal(hit(scene, camera, bound), 0);
    tour.detailedLook.line(lining);
    tour.update('tokyo', 700, 'medium');
    assert.ok(hit(scene, camera, bound) > 0);
  } finally { tour.dispose(); lining.map.dispose(); lining.dispose(); }
});
