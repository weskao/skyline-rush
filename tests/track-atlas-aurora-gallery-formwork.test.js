import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { AURORA_GALLERY_NAME, createAuroraGalleryGeometry } from '../src/aurora-gallery.ts';

test('Avalanche formwork marks fascia, rear wall and columns without staining snow, amber fittings or soffit', () => {
  const geometry = createAuroraGalleryGeometry(classicRoadRoute('aurora'));
  try {
    const mask = geometry.getAttribute('galleryConcrete');
    assert.ok(mask, 'the gallery publishes the concrete-only finish mask');
    assert.equal(mask.count, geometry.attributes.position.count);
    for (const i of [0, 2, 8, 12, 15, 144, 150]) assert.equal(mask.getX(i), 1, `concrete at ${i}`);
    for (const i of [4, 7, 16, 20, 24, 32, 152, 156]) assert.equal(mask.getX(i), 0, `untreated at ${i}`);
  } finally { geometry.dispose(); }
});

test('Gallery finish follows the selected surface tier and does not rebuild with the touch cap or origin', () => {
  const scene = new Scene(), route = classicRoadRoute('aurora'), aurora = createAuroraEscarpment(scene);
  try {
    aurora.update(route, 4080, 'low', 'low');
    const mesh = scene.getObjectByName(AURORA_GALLERY_NAME);
    const geometry = mesh.geometry, material = mesh.material;
    const shader = {uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    material.onBeforeCompile(shader);
    const strength = shader.uniforms.auroraGalleryFormwork;
    assert.ok(strength, 'selected quality reaches the actual gallery shader');
    assert.equal(strength.value, 0);
    for (const tier of ['medium', 'high']) {
      aurora.update(route, 4360, 'low', tier);
      assert.equal(strength.value, 1);
      assert.equal(mesh.geometry, geometry);
      assert.equal(mesh.material, material);
    }
    aurora.update(route, 4360, 'low');
    assert.equal(strength.value, 0);
    aurora.update(route, 6200, 'high');
    assert.equal(mesh.visible, false);
  } finally { aurora.dispose(); }
});
