// The countdown light-up: the procedural rear LED spreads outward (rear-light.ts) and the GLB that covers it must too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CARS } from '../src/car-catalog.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { bindGarageRig } from '../src/garage-model-rig.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { parseGlb } from '../scripts/assets/check-glb.mjs';

/** Cars whose approved model has no lit tail lamp. Solar has atlas-backed lenses tested separately. */
const UNLIT = ['riftfin-t2'];
const EDGE = 0.08;

const compiled = material => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.physical;
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
};
const smoothstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

/** The shader's own sum on the CPU: [car-space x, share of the lamp's light that shows] for every lamp vertex. */
function lampLevels(instance, lamps) {
  instance.updateWorldMatrix(true, true);
  const toCar = instance.matrixWorld.clone().invert(), at = new THREE.Vector3();
  return lamps.flatMap(mesh => {
    const { tailLightAxis, tailLightEdge } = compiled(mesh.material).uniforms;
    const position = mesh.geometry.attributes.position;
    return Array.from({ length: position.count }, (_, i) => {
      at.fromBufferAttribute(position, i);
      const reach = Math.abs(new THREE.Vector4(at.x, at.y, at.z, 1).dot(tailLightAxis.value));
      return [at.applyMatrix4(mesh.matrixWorld).applyMatrix4(toCar).x, 1 - smoothstep(tailLightEdge.value, tailLightEdge.value + EDGE, reach)];
    });
  });
}

const files = Object.values(CARS).flatMap(({ model }) =>
  [MODEL_MANIFEST[model].url, ...MODEL_MANIFEST[model].lods.map(lod => lod.url)].map(path => ({ model, path })));
for (const { model, path } of files) {
  const atlasLenses = model === 'solar-vortex-gt';
  const behavior = atlasLenses ? 'the atlas lenses retain brake and boost power' : 'the tail light spreads from its inner ends to both outer tips';
  test(`${path}: ${behavior}`, async () => {
    const { scene: instance } = await parseGlb(readFileSync(new URL(`../public/${path}`, import.meta.url)));
    const car = makeCar(CAR_STYLES.roadster), lights = car.userData.rearLight.group.getObjectByName('Rear LED core').parent;
    instance.scale.set(1.04, 1.02, 1.02); // car-display-size.ts
    car.position.set(12, 1, -300);
    car.rotation.set(0.1, 0.7, 0);
    car.add(instance);
    const rig = bindGarageRig(car, instance);
    const lamps = [];
    instance.traverse(o => { if (o.isMesh && o.material.name.endsWith('_light')) lamps.push(o); });
    if (atlasLenses) {
      assert.equal(lamps.length, 0, 'Solar lights its atlas lenses and painted lip lamp, with no added lamp mesh');
      const paint = instance.getObjectByName('body').material;
      assert.equal(paint.name, 'solar_paint');
      assert.match(compiled(paint).fragmentShader, /solarLens/, 'only the atlas lenses and lip lamp glow');
      const led = lights.getObjectByName('Rear LED core').material;
      for (const power of [1, 2, 4, 1]) {
        led.emissiveIntensity = power;
        rig.update();
        assert.equal(paint.emissiveIntensity, power - 1, 'atlas supplies cruising red; brake and boost add power');
      }
      rig.dispose();
      return;
    }
    assert.equal(lamps.length === 0, UNLIT.includes(model), 'lit tail lamps');
    if (!lamps.length) { rig.dispose(); return; }

    const shown = width => { lights.scale.x = width; rig.update(); return lampLevels(instance, lamps); };
    assert.ok(shown(0).every(([, level]) => level < 1e-6), 'dark when the 3 appears');
    assert.ok(shown(1).every(([, level]) => level === 1), 'fully lit afterwards');
    let before = 0;
    for (const width of [0.25, 0.5, 0.75]) {
      const levels = shown(width), lit = levels.filter(([, level]) => level > 0.5).map(([x]) => x);
      const dark = levels.filter(([, level]) => level < 0.5).map(([x]) => Math.abs(x));
      assert.ok(lit.length >= before && dark.length, `partly lit at ${width}`);
      if (lit.length) assert.ok(Math.max(...lit.map(Math.abs)) <= Math.min(...dark) + 1e-6, `lit from the middle out at ${width}`);
      before = lit.length;
    }
    const half = shown(0.75).filter(([, level]) => level > 0.5).map(([x]) => x);
    assert.ok(half.some(x => x < 0) && half.some(x => x > 0), 'both sides together');
    rig.dispose();
  });
}

test('the glow and the lens colour spread together, in one program shared by every car', () => {
  const car = makeCar(CAR_STYLES.roadster), instance = new THREE.Group();
  const lamp = new THREE.MeshStandardMaterial({ name: 'x_light' }), paint = new THREE.MeshStandardMaterial({ name: 'x_paint' });
  const left = new THREE.Mesh(new THREE.BoxGeometry(), lamp), right = new THREE.Mesh(left.geometry, lamp), body = new THREE.Mesh(left.geometry, paint);
  left.position.x = -2; right.position.x = 2;
  instance.add(left, right, body);
  const rig = bindGarageRig(car, instance);
  rig.update();
  assert.notEqual(left.material, right.material, 'lamps sharing a geometry each know their own place on the car');
  assert.equal(left.material.customProgramCacheKey(), right.material.customProgramCacheKey());
  const shader = compiled(left.material);
  const { fragmentShader } = shader, masked = fragmentShader.indexOf('totalEmissiveRadiance *= tailLit;');
  assert.ok(masked > fragmentShader.indexOf('#include <emissivemap_fragment>'));
  // A red lens in sunlight looks lit: its own colour is dimmed too, before the lights read it.
  const lens = fragmentShader.indexOf('diffuseColor.rgb *= mix(0.06, 1.0, tailLit);');
  assert.ok(lens > 0 && lens < fragmentShader.indexOf('#include <lights_physical_fragment>'));
  assert.match(shader.vertexShader, /vTailLightReach = dot\(tailLightAxis, vec4\(position, 1\.0\)\);/);
  // The paint has its own warmed livery program, but the tail sweep must never dim it.
  const bodyShader = compiled(body.material);
  assert.match(bodyShader.fragmentShader, /solarStripe/, 'body retains its prebound livery');
  assert.doesNotMatch(bodyShader.vertexShader, /tailLightAxis|vTailLightReach/, 'the lamp sweep does not modify body paint');
  assert.doesNotMatch(bodyShader.fragmentShader, /tailLightEdge|tailLit/, 'the lamp sweep does not dim body paint');
  assert.equal(bodyShader.uniforms.tailLightEdge, undefined, 'paint does not receive countdown state');
  assert.equal(Object.hasOwn(paint, 'onBeforeCompile'), false, 'cached paint original untouched');
  assert.equal(Object.hasOwn(lamp, 'onBeforeCompile'), false, 'cached lamp original untouched');
  rig.dispose();
});
