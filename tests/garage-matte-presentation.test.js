// A matte paint reads as diffuse in the Garage: the card sweep is soft and the 3D cyan ribbon is weaker and wider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { PAINTS } from '../src/appearance.ts';
import { createGarageStage } from '../src/garage-stage.ts';
import { defaultGarageCamera } from '../src/garage-camera.ts';
import { createGaragePaintSweep } from '../src/garage-paint-shader.ts';
import { vfxSettings } from '../src/vfx-settings.ts';
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');

test('a matte sweep is about a third as strong and wider than the glossy one, at every enabled tier', () => {
  const sweep = createGaragePaintSweep(new THREE.MeshPhysicalMaterial());
  for (const [quality, glossy] of [['medium', 0.11], ['high', 0.23]]) {
    sweep.setMatte(false);
    sweep.update(1, quality, true, false);
    assert.equal(sweep.uniforms.strength.value, glossy);
    assert.equal(sweep.uniforms.width.value, 1);
    sweep.setMatte(true);
    sweep.update(1, quality, true, false);
    assert.ok(Math.abs(sweep.uniforms.strength.value - glossy * 0.35) < 1e-9, quality);
    assert.ok(sweep.uniforms.width.value < 0.6, 'a wider ribbon has a smaller falloff factor');
  }
  sweep.update(2, 'low', true, false);
  assert.equal(sweep.uniforms.strength.value, 0, 'Low stays off for a matte paint');
  sweep.update(3, 'high', true, true);
  assert.equal(sweep.uniforms.strength.value, 0, 'reduced motion stays off');
});

test('the shader reads the width uniform and its program cache key moved with the code', () => {
  const material = new THREE.MeshPhysicalMaterial();
  createGaragePaintSweep(material);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
  material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.garagePaintWidth, 'uniform handed to the program');
  assert.match(shader.fragmentShader, /uniform float garagePaintWidth/);
  assert.equal(material.customProgramCacheKey(), 'garage-paint-sweep-v2');
});

test('the Garage stage feeds the paint\'s matte flag to the 3D sweep and restores it for glossy paints', () => {
  const stage = createGarageStage(new THREE.Texture(), new THREE.Texture());
  const material = stage.scene.children.find(child => child.userData.body).userData.body.material;
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
  material.onBeforeCompile(shader);
  const camera = new THREE.PerspectiveCamera(49, 1.5, .1, 500);
  stage.configureVFX(vfxSettings({ enabled: true, quality: 'high', airflow: true }));
  const strength = paint => { stage.setPaint(paint); stage.update(camera, defaultGarageCamera(), 1, false); return shader.uniforms.garagePaintStrength.value; };
  const glossy = strength(PAINTS.pearl);
  assert.equal(glossy, 0.23);
  assert.ok(Math.abs(strength(PAINTS['matte-gray']) - glossy * 0.35) < 1e-9);
  assert.equal(strength(PAINTS.crimson), glossy, 'the next glossy paint is back to full strength');
  stage.dispose();
});

test('the paint card tells GaragePaintPreview whether the finish is matte instead of hard-coding an id', () => {
  const panel = read('GaragePanel.vue'), preview = read('GaragePaintPreview.vue');
  assert.match(panel, /<GaragePaintPreview :id="id" :color="paint\.paint" :matte="paint\.matte === true"/);
  assert.match(preview, /matte\?: boolean/);
  assert.match(preview, /:data-matte="matte \|\| undefined"/);
  assert.doesNotMatch(preview, /matte-gray/);
});

test('a matte card swaps the glossy streak for a wide diffuse sweep and mutes the reflection line', () => {
  const css = read('GaragePaintPreview.vue');
  const rule = selector => css.match(new RegExp(selector.replace(/[[\]().]/g, '\\$&') + '\\s*\\{([^}]*)\\}'))?.[1] ?? '';
  const sheen = rule('.garage-paint-preview[data-matte] .garage-paint-sheen');
  assert.ok(sheen, 'matte sheen rule exists');
  assert.match(sheen, /width:\s*(6\d|7\d|8\d)%/, 'wide');
  assert.doesNotMatch(sheen, /#ffffff68/, 'no hard specular core');
  assert.doesNotMatch(sheen, /mix-blend-mode:\s*screen/, 'diffuse, not additive');
  assert.match(rule('.garage-paint-preview[data-matte] .garage-paint-reflection'), /opacity:\s*0?\.\d+/);
  assert.match(rule('.garage-paint-preview[data-matte] .garage-paint-reflection'), /box-shadow:\s*none/);
  // Every existing off switch still wins: the matte rule never sets animation or opacity on the sheen itself.
  assert.doesNotMatch(sheen, /animation|opacity|will-change/);
});
