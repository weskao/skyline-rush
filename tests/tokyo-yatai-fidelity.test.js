import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_YATAI_MODEL } from '../src/tokyo-yatai-manifest.ts';

const shipped = new URL(`../public/${TOKYO_YATAI_MODEL.url}`, import.meta.url);
const buffer = readFileSync(process.env.TOKYO_YATAI_FIDELITY_GLB || shipped);
const { scene } = await parseGlb(buffer);
scene.updateMatrixWorld(true);

function firstHit(object, start, direction) {
  return new Raycaster(new Vector3(...start), new Vector3(...direction)).intersectObject(object)[0];
}

for (const [kind, center, radius, axleEnd] of [
  ['ramen', -.35, .355, .66],
  ['oden', .18, .36, .49],
]) {
  const node = scene.getObjectByName(`yatai_${kind}`);
  test(`${kind} stands on two open-spoked wheels joined by an axle`, () => {
    for (const side of [-1, 1]) {
      const direction = [0, 0, -side];
      const at = (x, y) => firstHit(node, [center + x, y, side * (axleEnd + .08)], direction);
      const tread = at(0, .022);
      assert.ok(tread && side * tread.point.z > axleEnd - .09, `${kind}: missing ${side} ground-level wheel rim`);
      const hub = at(0, radius);
      assert.ok(hub && side * hub.point.z > axleEnd - .09, `${kind}: missing ${side} hub`);
      const spoke = at(radius * .63, radius);
      assert.ok(spoke && side * spoke.point.z > axleEnd - .09, `${kind}: missing ${side} radial spoke`);
      const gap = at(radius * .55, radius * .77);
      assert.ok(!gap || side * gap.point.z < axleEnd - .09, `${kind}: wheel filled between the spokes`);
    }
    const axle = firstHit(node, [center, -.08, 0], [0, 1, 0]);
    assert.ok(axle && Math.abs(axle.point.y - radius) < .055, `${kind}: missing through-axle under the deck`);
  });
}

test('oden has a see-through display and a physically divided warmer below it', () => {
  const oden = scene.getObjectByName('yatai_oden');
  const pane = firstHit(oden, [0, 1.02, 1.0], [0, 0, -1]);
  assert.ok(pane?.object.material.transparent, 'the customer-side display is missing transparent glazing');
  assert.ok(pane.object.material.opacity > 0 && pane.object.material.opacity < .5);
  const pan = x => firstHit(oden, [x, 1.08, .275], [0, -1, 0])?.point.y;
  assert.ok(pan(0) > pan(.22) + .06, 'the centre partition must rise above the well floor');
  assert.ok(pan(0) > pan(-.22) + .06, 'the divider must separate two recessed wells');
});

test('the ramen serving counter sits above both wheel treads', () => {
  const ramen = scene.getObjectByName('yatai_ramen');
  const counter = firstHit(ramen, [-.35, .96, .635], [0, -1, 0]);
  assert.ok(counter && Math.abs(counter.point.y - .79) < .01);
});

test('the ramen cook can reach the burner deck behind the serving counter', () => {
  const ramen = scene.getObjectByName('yatai_ramen');
  const deck = firstHit(ramen, [-.24, 1.08, -.25], [0, -1, 0]);
  assert.ok(deck && Math.abs(deck.point.y - .647) < .01, `burner deck is covered at ${deck?.point.y}`);
});

test('refined paper lanterns carry their colors through the shared glow material', () => {
  const paper = name => scene.getObjectByName(name).getObjectsByProperty('isMesh', true)
    .find(mesh => mesh.material.name === 'Lantern paper').geometry.attributes.color;
  const ramen = paper('yatai_ramen_lantern'), izakaya = paper('paper_lantern_izakaya');
  assert.ok(ramen.getY(0) > izakaya.getY(0));
  assert.ok(izakaya.getX(0) > izakaya.getY(0));
});

test('the two stalls retain their placement envelopes and original hanging pivots', () => {
  const json = glbJson(buffer);
  for (const [kind, bounds, mounts] of [
    ['ramen', [-1.96, 0, -.86, 2.025, 2.65, 1.24], { lantern: [0, 1.875, .87], noren: [0, 1.63875, .77] }],
    ['oden', [-1.315, 0, -.665, 1.44, 2.32, 1.045], { lantern: [-1.05, 1.717, .655], noren: [0, 1.54875, .595] }],
  ]) {
    const key = `yatai_${kind}`;
    const box = new Box3().setFromObject(scene.getObjectByName(key), true);
    for (const [i, value] of [...box.min.toArray(), ...box.max.toArray()].entries()) {
      assert.ok(Math.abs(value - bounds[i]) < .006, `${key} bound ${i} is ${value}, expected ${bounds[i]}`);
    }
    for (const [part, expected] of Object.entries(mounts)) {
      const { translation } = json.nodes.find(node => node.name === `${key}_${part}`);
      assert.ok(translation.every((value, i) => Math.abs(value - expected[i]) < .003), `${key} ${part} pivot moved: ${translation}`);
    }
  }
});
