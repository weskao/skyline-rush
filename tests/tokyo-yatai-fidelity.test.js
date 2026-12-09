import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_YATAI_MODEL } from '../src/tokyo-yatai-manifest.ts';
import { tokyoVendorKit } from '../src/tokyo-yatai-procedural.ts';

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

test('the painted strokes of メ do not share a plane where they cross', () => {
  const noren = scene.getObjectByName('yatai_ramen_noren');
  const ray = new Raycaster(new Vector3(.31, 1.629, 1), new Vector3(0, 0, -1));
  const strokes = ray.intersectObject(noren).filter(hit =>
    hit.object.geometry.getAttribute('color').getY(hit.face.a) > .65);
  assert.equal(strokes.length, 2, 'both pale brush strokes should cover the junction');
  const relief = strokes[0].point.z - strokes[1].point.z;
  assert.ok(relief >= .001 && relief < .004, `crossing relief must be shallow and visible after quantization, measured ${relief} m`);
});

test('the yatai roof coverings have separate upper and lower surfaces', () => {
  for (const [kind, below, expectedThickness] of [['ramen', 2.37, .025], ['oden', 2.03, .037]]) {
    const stall = scene.getObjectByName(`yatai_${kind}`);
    const above = firstHit(stall, [.14, 3, .38], [0, -1, 0]);
    const inside = firstHit(stall, [.14, below, .38], [0, 1, 0]);
    assert.ok(above && inside, `${kind} should have roof surfaces visible from above and below`);
    const thickness = above.point.y - inside.point.y;
    assert.ok(Math.abs(thickness - expectedThickness) < .002,
      `${kind} roof thickness is ${thickness} m, expected ${expectedThickness} m`);
  }
});

test('all detailed and fallback lanterns have red paper and emit red light', () => {
  const stalls = ['yatai_ramen_lantern', 'yatai_oden_lantern'];
  const detailed = [...stalls, 'paper_lantern_izakaya', 'paper_lantern', 'paper_lantern_round'];
  for (const [kit, names] of [[scene, detailed], [tokyoVendorKit(), stalls]]) {
    for (const name of names) {
      const paper = kit.getObjectByName(name)?.getObjectsByProperty('isMesh', true)
        .find(mesh => mesh.material.name === 'Lantern paper');
      assert.ok(paper, `${name} is missing its paper surface`);
      const colors = paper.geometry.getAttribute('color');
      for (let i = 0; i < colors.count; i++) {
        assert.ok(colors.getX(i) > 12 * Math.max(colors.getY(i), colors.getZ(i)), `${name} paper must be red`);
      }
      const { r, g, b } = paper.material.emissive;
      assert.ok(r > 4 * Math.max(g, b) && paper.material.emissiveIntensity > 0, `${name} must emit red light`);
    }
  }
});

test('the izakaya lantern presents three bold characters across its street-facing paper', () => {
  const lantern = scene.getObjectByName('paper_lantern_izakaya');
  for (const center of [-.245, -.375, -.505]) {
    const strokes = [];
    for (let row = -5; row <= 5; row++) {
      for (let column = -11; column <= 11; column++) {
        const x = column * .01, y = center + row * .01;
        const hit = firstHit(lantern, [x, y, 1], [0, 0, -1]);
        const colors = hit?.object.geometry.getAttribute('color');
        if (colors && colors.getX(hit.face.a) < .022) strokes.push(x);
      }
    }
    assert.ok(strokes.length >= 27 && Math.max(...strokes) - Math.min(...strokes) >= .13,
      `letter at ${center} m needs a wide, heavy ink silhouette, measured ${strokes.length} hits`);
  }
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
